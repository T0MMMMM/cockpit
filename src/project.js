import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

const SETTINGS = '.claude/settings.local.json'
const STATE = '.claude/cockpit.json'
const RULES = '.claude/rules/cockpit-profil.md'
const STYLE_NAME = 'cockpit-profil'
const STYLE = `.claude/output-styles/${STYLE_NAME}.md`
// Never turned off: Claude Code's own parts, and the mod, which draws the limits of every session.
export const MOD = 'cockpit@a-better-claude-life'
const isProtected = id => id.endsWith('@builtin') || id === MOD

// The server the workers of another AI are reached through.
const WORKER_SERVERS = { gemini: 'antigravity' }

const hash = content => createHash('sha256').update(content).digest('hex')
const pluginName = id => id.split('@')[0]

function readJson(path) {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    throw new Error(`${path} n'est pas un JSON lisible : corrige-le d'abord, je n'y touche pas`)
  }
}

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

/** What the active profile changed in this folder, or null without one. */
export function activeState(folder) {
  return readJson(join(folder, STATE))
}

function editedFiles(folder, state) {
  return Object.entries(state?.files ?? {})
    .filter(([path, digest]) => existsSync(join(folder, path)) && hash(readFileSync(join(folder, path))) !== digest)
    .map(([path]) => path)
}

/**
 * Works out what a profile changes in a folder, writing nothing.
 * @param installed what the account loads everywhere: `skills`, `plugins` ({id, name, servers}), `servers`
 */
export function planProfile(folder, profile, installed) {
  const state = activeState(folder)
  readJson(join(folder, SETTINGS))
  const edited = editedFiles(folder, state)
  if (edited.length > 0) throw new Error(`Modifié depuis le dernier profil : ${edited.join(', ')}. Renomme ou supprime d'abord ces fichiers.`)

  const isKept = (list, name) => list === undefined || list.includes(name)
  const keptPlugins = profile.plugins?.map(pluginName)
  const cutSkills = installed.skills.filter(skill => !isKept(profile.skills, skill))
  const cutPlugins = installed.plugins.filter(plugin => !isProtected(plugin.id) && !isKept(keptPlugins, plugin.name))
  // A plugin cut takes its servers with it.
  const servers = [...installed.servers, ...installed.plugins.filter(plugin => !cutPlugins.includes(plugin)).flatMap(plugin => plugin.servers)]
  const needed = (profile.claude?.workers ?? []).map(worker => WORKER_SERVERS[worker.provider])
  const cutServers = servers.filter(server => !isKept(profile.mcp, server) && !needed.includes(server))
  const isManaged = skill => Object.keys(state?.files ?? {}).some(path => path.startsWith(`.claude/skills/${skill}/`))
  const isPresent = skill =>
    installed.skills.includes(skill) || (existsSync(join(folder, '.claude/skills', skill)) && !isManaged(skill))

  const settings = {}
  if (cutPlugins.length > 0) settings.enabledPlugins = Object.fromEntries(cutPlugins.map(plugin => [plugin.id, false]))
  if (cutSkills.length > 0) settings.skillOverrides = Object.fromEntries(cutSkills.map(skill => [skill, 'off']))
  if (cutServers.length > 0) settings.deniedMcpServers = cutServers.map(serverName => ({ serverName }))
  if (profile.system) settings.outputStyle = STYLE_NAME
  if (profile.claude?.model) settings.model = profile.claude.model
  if (profile.claude?.effort) settings.effortLevel = profile.claude.effort

  return {
    profile,
    settings,
    cut: { skills: cutSkills, plugins: cutPlugins.map(plugin => plugin.name), servers: cutServers },
    downloads: (profile.skills ?? []).filter(skill => !isPresent(skill)),
    missingPlugins: (profile.plugins ?? []).filter(id => !installed.plugins.some(plugin => plugin.name === pluginName(id))),
    needsMod: Boolean(profile.claude?.workers?.length || profile.claude?.compaction) && !installed.plugins.some(plugin => plugin.id === MOD),
    missingServers: (profile.mcp ?? []).filter(server => !servers.includes(server)),
  }
}

// Lays the settings over those of the folder and lists each change, so that it can be taken back alone.
function mergeSettings(current, wanted) {
  const merged = structuredClone(current)
  const changes = []
  for (const [key, value] of Object.entries(wanted)) {
    if (Array.isArray(value)) {
      const added = value.filter(item => !(current[key] ?? []).some(old => isDeepStrictEqual(old, item)))
      merged[key] = [...(current[key] ?? []), ...added]
      changes.push({ key, added, isNew: !(key in current) })
    } else if (typeof value === 'object') {
      merged[key] = { ...current[key], ...value }
      for (const [name, after] of Object.entries(value)) changes.push({ key, name, before: current[key]?.[name], after, isNew: !(key in current) })
    } else {
      merged[key] = value
      changes.push({ key, before: current[key], after: value })
    }
  }

  return { merged, changes }
}

// Takes back each change still as the profile left it; one the person changed since is theirs.
function restoreSettings(current, changes) {
  const restored = structuredClone(current)
  for (const { key, name, before, after, added, isNew } of changes) {
    const holder = name === undefined ? restored : restored[key]
    const field = name ?? key
    if (holder === undefined) continue
    if (added) {
      if (Array.isArray(holder[key])) holder[key] = holder[key].filter(item => !added.some(ours => isDeepStrictEqual(ours, item)))
    } else if (isDeepStrictEqual(holder[field], after)) {
      if (before === undefined) delete holder[field]
      else holder[field] = before
    }
    if (isNew && restored[key] && Object.keys(restored[key]).length === 0) delete restored[key]
  }

  return restored
}

function git(folder, ...args) {
  try {
    return execFileSync('git', args, { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}

// Hides the profile's files from this clone's git alone, the project's .gitignore untouched.
function excludeFromGit(folder, paths) {
  const listed = git(folder, 'rev-parse', '--git-path', 'info/exclude')
  if (listed === null) return null
  const prefix = git(folder, 'rev-parse', '--show-prefix')
  const path = resolve(folder, listed)
  const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const block = `${text === '' || text.endsWith('\n') ? '' : '\n'}# profil cockpit\n${paths.map(one => `/${prefix}${one}`).join('\n')}\n`
  mkdirSync(dirname(path), { recursive: true })
  appendFileSync(path, block)

  return { path, block }
}

function listFiles(root, inner = '') {
  return readdirSync(join(root, inner), { withFileTypes: true }).flatMap(entry => {
    const path = inner ? `${inner}/${entry.name}` : entry.name
    if (entry.isDirectory()) return listFiles(root, path)
    // A link could point anywhere on the disk.
    if (!entry.isFile()) throw new Error(`Lien refusé dans un skill téléchargé : ${path}`)

    return [path]
  })
}

/**
 * Works out what a profile changes for one session, the folder's own profile set aside, writing nothing.
 */
export function planSession(folder, profile, installed) {
  const state = activeState(folder)
  const plan = planProfile(folder, profile, installed)
  const brought = [...new Set(Object.keys(state?.files ?? {}).flatMap(path => path.match(/^\.claude\/skills\/([^/]+)\//)?.[1] ?? []))]
  const extra = profile.skills ? brought.filter(skill => !profile.skills.includes(skill)) : []
  const { outputStyle, ...settings } = plan.settings
  if (extra.length > 0) settings.skillOverrides = { ...settings.skillOverrides, ...Object.fromEntries(extra.map(skill => [skill, 'off'])) }
  const own = state ? restoreSettings(readJson(join(folder, SETTINGS)) ?? {}, state.changes) : {}

  return { ...plan, settings: mergeSettings(own, settings).merged, downloads: plan.downloads.filter(skill => !brought.includes(skill)), replacesFolder: state !== null }
}

/** Writes in `place` what a planned session is launched with, and returns the flags and variables that name it. */
export function writeSession(place, plan, fetched) {
  const { name, system, instructions, claude } = plan.profile
  const at = file => join(place, file)
  write(at('settings.json'), JSON.stringify(plan.settings, null, 2))
  write(at('profile.json'), JSON.stringify({ profile: name, workers: claude?.workers, compaction: claude?.compaction }, null, 2))
  for (const [skill, folder] of Object.entries(fetched))
    for (const path of listFiles(folder)) write(at(`.claude/skills/${skill}/${path}`), readFileSync(join(folder, path)))
  const flags = ['--settings', at('settings.json'), '--add-dir', place]
  const prompt = [system, instructions].filter(Boolean).join('\n\n')
  if (prompt) {
    write(at('prompt.md'), `${prompt}\n`)
    flags.push('--append-system-prompt-file', at('prompt.md'))
  }
  // The folder's profile sits in its local settings: they are left out, the person's own part given back above.
  if (plan.replacesFolder) flags.push('--setting-sources', 'user,project')

  // The mod reads its part of the profile there.
  return { flags, env: { COCKPIT_PROFILE: at('profile.json') } }
}

/**
 * Puts a planned profile in a folder, the one before it taken out first.
 * @param fetched the folder each downloaded skill was fetched to, by skill name
 */
export function applyProfile(folder, plan, fetched) {
  const contents = new Map()
  // An output style is what Claude Code adds to its system prompt.
  if (plan.profile.system)
    contents.set(STYLE, Buffer.from(`---\nname: ${STYLE_NAME}\ndescription: Profil cockpit\nkeep-coding-instructions: true\n---\n\n${plan.profile.system}\n`))
  if (plan.profile.instructions) contents.set(RULES, Buffer.from(`${plan.profile.instructions}\n`))
  for (const skill of plan.downloads)
    for (const path of listFiles(fetched[skill])) contents.set(`.claude/skills/${skill}/${path}`, readFileSync(join(fetched[skill], path)))

  removeProfile(folder)
  const taken = [...contents.keys()].find(path => existsSync(join(folder, path)))
  if (taken) throw new Error(`${taken} existe déjà et ne vient pas d'un profil : renomme-le d'abord`)
  const current = readJson(join(folder, SETTINGS))
  const { merged, changes } = mergeSettings(current ?? {}, plan.settings)
  const files = Object.fromEntries([...contents].map(([path, content]) => [path, hash(content)]))
  const hidden = [SETTINGS, STATE, ...[STYLE, RULES].filter(path => contents.has(path)), ...plan.downloads.map(skill => `.claude/skills/${skill}/`)]
  const exclude = excludeFromGit(folder, hidden)

  // `workers` and `compaction` are for the mod, which reads this file as a session starts.
  const { workers, compaction } = plan.profile.claude ?? {}
  // Written first: a copy cut short is then still undone by `off`.
  write(join(folder, STATE), `${JSON.stringify({ profile: plan.profile.name, workers, compaction, hadSettings: current !== null, changes, files, exclude }, null, 2)}\n`)
  for (const [path, content] of contents) write(join(folder, path), content)
  if (current !== null || Object.keys(merged).length > 0) write(join(folder, SETTINGS), `${JSON.stringify(merged, null, 2)}\n`)
}

function removeEmptyFolders(folder, path) {
  for (let inner = dirname(path); inner !== '.'; inner = dirname(inner)) {
    const full = join(folder, inner)
    if (!existsSync(full)) continue
    if (readdirSync(full).length > 0) return
    rmdirSync(full)
  }
}

/** Takes the active profile out of a folder. Files edited since are left there, and returned in `kept`. */
export function removeProfile(folder) {
  const state = activeState(folder)
  if (!state) return { profile: null, kept: [] }
  const settings = readJson(join(folder, SETTINGS))
  const kept = editedFiles(folder, state)

  if (settings) {
    const restored = restoreSettings(settings, state.changes)
    if (!state.hadSettings && Object.keys(restored).length === 0) rmSync(join(folder, SETTINGS))
    else write(join(folder, SETTINGS), `${JSON.stringify(restored, null, 2)}\n`)
  }
  for (const path of Object.keys(state.files)) {
    if (!kept.includes(path)) rmSync(join(folder, path), { force: true })
    removeEmptyFolders(folder, path)
  }
  if (state.exclude && existsSync(state.exclude.path))
    writeFileSync(state.exclude.path, readFileSync(state.exclude.path, 'utf8').replace(state.exclude.block, () => ''))
  rmSync(join(folder, STATE))
  removeEmptyFolders(folder, STATE)

  return { profile: state.profile, kept }
}
