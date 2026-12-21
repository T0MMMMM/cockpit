import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { activeState, applyProfile, planProfile, planSession, removeProfile } from '../src/project.js'

const INSTALLED = {
  skills: ['naming', 'pdf-maison'],
  plugins: [
    { id: 'superpowers@officiel', name: 'superpowers', servers: [] },
    { id: 'design@synced', name: 'design', servers: ['plugin:design:figma', 'plugin:design:slack'] },
    { id: 'cockpit@a-better-claude-life', name: 'cockpit', servers: [] },
    { id: 'privacy@builtin', name: 'privacy', servers: [] },
  ],
  servers: ['antigravity'],
}
const FRONT = {
  name: 'front',
  description: 'Front',
  skills: ['naming', 'motion'],
  plugins: ['design@synced', 'absent@officiel'],
  mcp: ['plugin:design:figma'],
  instructions: 'Tu es expert front.',
  claude: { model: 'sonnet', effort: 'high' },
}

function project() {
  const folder = mkdtempSync(join(tmpdir(), 'cockpit-'))
  const source = join(folder, '..', `${folder.split(/[\\/]/).pop()}-source`)
  mkdirSync(source)
  writeFileSync(join(source, 'SKILL.md'), '---\nname: motion\n---\n')

  return { folder, fetched: { motion: source }, settingsPath: join(folder, '.claude/settings.local.json') }
}
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const use = ({ folder, fetched }, profile = FRONT, installed = INSTALLED) =>
  applyProfile(folder, planProfile(folder, profile, installed), fetched)

test('a profile turns off what it does not name and brings what is missing', () => {
  const at = project()
  const plan = planProfile(at.folder, FRONT, INSTALLED)
  assert.deepEqual(plan.downloads, ['motion'])
  assert.deepEqual(plan.missingPlugins, ['absent@officiel'])
  applyProfile(at.folder, plan, at.fetched)
  assert.deepEqual(json(at.settingsPath), {
    enabledPlugins: { 'superpowers@officiel': false },
    skillOverrides: { 'pdf-maison': 'off' },
    deniedMcpServers: [{ serverName: 'antigravity' }, { serverName: 'plugin:design:slack' }],
    model: 'sonnet',
    effortLevel: 'high',
  })
  assert.match(readFileSync(join(at.folder, '.claude/rules/cockpit-profil.md'), 'utf8'), /expert front/)
  assert.ok(existsSync(join(at.folder, '.claude/skills/motion/SKILL.md')))
  assert.equal(activeState(at.folder).profile, 'front')
})

test('a system prompt is laid as an output style, then taken back', () => {
  const at = project()
  mkdirSync(join(at.folder, '.claude'))
  writeFileSync(at.settingsPath, '{"outputStyle":"Concise"}')
  use(at, { name: 'code', description: 'Code', system: 'Tu écris du code.' })
  assert.equal(json(at.settingsPath).outputStyle, 'cockpit-profil')
  const style = readFileSync(join(at.folder, '.claude/output-styles/cockpit-profil.md'), 'utf8')
  assert.match(style, /^---\nname: cockpit-profil\n[^]*keep-coding-instructions: true\n---\n\nTu écris du code\.\n$/)
  removeProfile(at.folder)
  assert.equal(json(at.settingsPath).outputStyle, 'Concise')
  assert.equal(existsSync(join(at.folder, '.claude/output-styles')), false)
})

test('off gives back the folder as it was, the settings made since kept', () => {
  const at = project()
  mkdirSync(join(at.folder, '.claude'))
  const before = { model: 'opus', permissions: { allow: ['Bash(ls)'] }, deniedMcpServers: [{ serverName: 'autre' }] }
  writeFileSync(at.settingsPath, JSON.stringify(before))
  use(at)
  const during = json(at.settingsPath)
  during.permissions.allow.push('Bash(pwd)')
  writeFileSync(at.settingsPath, JSON.stringify(during))
  removeProfile(at.folder)
  assert.deepEqual(json(at.settingsPath), { ...before, permissions: { allow: ['Bash(ls)', 'Bash(pwd)'] } })
  assert.equal(activeState(at.folder), null)
  assert.equal(existsSync(join(at.folder, '.claude/skills')), false)
})

test('off leaves no trace in a folder that had none', () => {
  const at = project()
  use(at)
  removeProfile(at.folder)
  assert.equal(existsSync(join(at.folder, '.claude')), false)
})

test('a setting the person changed under a profile stays theirs', () => {
  const at = project()
  use(at)
  writeFileSync(at.settingsPath, JSON.stringify({ ...json(at.settingsPath), model: 'opus' }))
  removeProfile(at.folder)
  assert.deepEqual(json(at.settingsPath), { model: 'opus' })
})

test('going from one profile to another keeps nothing of the first', () => {
  const at = project()
  use(at)
  use(at, { name: 'leger', description: 'Léger', skills: [], plugins: [], mcp: [] })
  const settings = json(at.settingsPath)
  assert.equal(settings.model, undefined)
  assert.equal(settings.enabledPlugins['design@synced'], false)
  assert.equal(existsSync(join(at.folder, '.claude/skills')), false)
  removeProfile(at.folder)
  assert.equal(existsSync(join(at.folder, '.claude')), false)
})

test('a list left out keeps everything, and neither the mod nor a built-in plugin is ever turned off', () => {
  const at = project()
  const plan = planProfile(at.folder, { name: 'x', description: 'x' }, INSTALLED)
  assert.deepEqual(plan.settings, {})
  const none = planProfile(at.folder, { name: 'x', description: 'x', plugins: [] }, INSTALLED)
  assert.deepEqual(Object.keys(none.settings.enabledPlugins), ['superpowers@officiel', 'design@synced'])
})

test('workers and compaction are handed to the mod, the server a worker needs kept', () => {
  const at = project()
  const claude = { workers: [{ provider: 'gemini', model: 'gemini-4-neon-high', count: 2 }], compaction: { threshold: 80 } }
  use(at, { name: 'equipe', description: 'x', mcp: [], claude })
  const state = activeState(at.folder)
  assert.deepEqual([state.workers, state.compaction], [claude.workers, claude.compaction])
  assert.equal(json(at.settingsPath).deniedMcpServers.some(server => server.serverName === 'antigravity'), false)
})

test("a session turns off the skills the folder's profile brought", () => {
  const at = project()
  use(at)
  const plan = planSession(at.folder, { name: 'code', description: 'Code', skills: ['naming', 'tdd'] }, INSTALLED)
  assert.deepEqual(plan.settings.skillOverrides, { 'pdf-maison': 'off', motion: 'off' })
  assert.deepEqual(plan.downloads, ['tdd'])
  assert.deepEqual(planSession(at.folder, FRONT, INSTALLED).downloads, [])
})

test("a skill of the project's own is used as it is, never written over", () => {
  const at = project()
  mkdirSync(join(at.folder, '.claude/skills/motion'), { recursive: true })
  writeFileSync(join(at.folder, '.claude/skills/motion/SKILL.md'), 'à moi')
  use(at)
  removeProfile(at.folder)
  assert.equal(readFileSync(join(at.folder, '.claude/skills/motion/SKILL.md'), 'utf8'), 'à moi')
})

test('a file edited since the profile is kept, and stops the next one', () => {
  const at = project()
  use(at)
  const rules = join(at.folder, '.claude/rules/cockpit-profil.md')
  writeFileSync(rules, 'mes notes')
  assert.throws(() => planProfile(at.folder, FRONT, INSTALLED), /cockpit-profil\.md/)
  assert.deepEqual(removeProfile(at.folder).kept, ['.claude/rules/cockpit-profil.md'])
  assert.equal(readFileSync(rules, 'utf8'), 'mes notes')
})

test('unreadable settings are left alone', () => {
  const at = project()
  mkdirSync(join(at.folder, '.claude'))
  writeFileSync(at.settingsPath, '{ pas du json')
  assert.throws(() => planProfile(at.folder, FRONT, INSTALLED), /settings\.local\.json/)
  assert.equal(readFileSync(at.settingsPath, 'utf8'), '{ pas du json')
})

test('git sees nothing of a profile, in a subfolder too', () => {
  const at = project()
  const inner = join(at.folder, 'app')
  mkdirSync(inner)
  const git = (...args) => execFileSync('git', args, { cwd: at.folder, encoding: 'utf8' })
  git('init', '-q')
  const exclude = join(at.folder, '.git/info/exclude')
  const before = existsSync(exclude) ? readFileSync(exclude, 'utf8') : ''
  use({ ...at, folder: inner })
  assert.equal(git('status', '--porcelain', '-uall'), '')
  removeProfile(inner)
  assert.equal(existsSync(exclude) ? readFileSync(exclude, 'utf8') : '', before)
})
