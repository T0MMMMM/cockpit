import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

/** The catalogue shipped with this script. */
export const CATALOG = fileURLToPath(new URL('..', import.meta.url))

const PROFILE_NAME = /^[a-z0-9][a-z0-9-]*$/
const ITEM_NAME = /^[\w][\w.@: -]*$/
const EFFORTS = ['low', 'medium', 'high', 'xhigh']
const PROVIDERS = ['claude', 'gemini']
const FIELDS = ['description', 'extends', 'skills', 'plugins', 'mcp', 'system', 'instructions', 'targets']
const LISTS = ['skills', 'plugins', 'mcp']
const TEXTS = ['system', 'instructions']

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value)

function readYaml(path, label) {
  let value
  try {
    value = parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new Error(`${label} : YAML illisible (${error.message.split('\n')[0]})`)
  }
  if (!isObject(value)) throw new Error(`${label} : le fichier doit contenir des champs`)

  return value
}

function refuseUnknown(fields, known, label) {
  const unknown = Object.keys(fields).filter(field => !known.includes(field))
  if (unknown.length > 0) throw new Error(`${label} : champ inconnu « ${unknown[0]} » (possibles : ${known.join(', ')})`)
}

// Workers and compaction are read by the mod: the model's name ends up in the prompt, so it must be only a name.
function checkForMod({ workers, compaction }, label) {
  if (workers !== undefined && !Array.isArray(workers)) throw new Error(`${label} : « workers » doit être une liste`)
  for (const worker of workers ?? []) {
    if (!isObject(worker)) throw new Error(`${label} : chaque worker doit contenir des champs`)
    refuseUnknown(worker, ['provider', 'model', 'count', 'effort'], label)
    if (!PROVIDERS.includes(worker.provider)) throw new Error(`${label} : « provider » inconnu : ${worker.provider} (possibles : ${PROVIDERS.join(', ')})`)
    if (!/^[\w.-]{1,60}$/.test(worker.model ?? '')) throw new Error(`${label} : « model » d'un worker refusé : ${worker.model}`)
    if (!Number.isInteger(worker.count) || worker.count < 1 || worker.count > 20) throw new Error(`${label} : « count » doit aller de 1 à 20`)
    if (worker.effort !== undefined && ![...EFFORTS, 'max'].includes(worker.effort)) throw new Error(`${label} : effort inconnu « ${worker.effort} »`)
  }
  if (compaction === undefined) return
  if (!isObject(compaction)) throw new Error(`${label} : « compaction » doit contenir des champs`)
  refuseUnknown(compaction, ['threshold'], label)
  if (!Number.isInteger(compaction.threshold) || compaction.threshold < 20 || compaction.threshold > 95)
    throw new Error(`${label} : « threshold » doit aller de 20 à 95`)
}

function check(profile, label) {
  refuseUnknown(profile, FIELDS, label)
  if (typeof profile.description !== 'string') throw new Error(`${label} : « description » est obligatoire`)
  for (const field of ['extends', ...TEXTS])
    if (profile[field] !== undefined && typeof profile[field] !== 'string') throw new Error(`${label} : « ${field} » doit être un texte`)
  for (const field of LISTS) {
    if (profile[field] === undefined) continue
    if (!Array.isArray(profile[field])) throw new Error(`${label} : « ${field} » doit être une liste`)
    const invalid = profile[field].find(item => typeof item !== 'string' || !ITEM_NAME.test(item))
    if (invalid !== undefined) throw new Error(`${label} : nom refusé dans « ${field} » : ${invalid}`)
  }
  const targets = profile.targets ?? {}
  if (!isObject(targets)) throw new Error(`${label} : « targets » doit contenir des champs`)
  refuseUnknown(targets, ['claude'], label)
  const claude = targets.claude ?? {}
  if (!isObject(claude)) throw new Error(`${label} : « targets.claude » doit contenir des champs`)
  refuseUnknown(claude, ['model', 'effort', 'workers', 'compaction'], label)
  if (claude.model !== undefined && typeof claude.model !== 'string') throw new Error(`${label} : « model » doit être un texte`)
  if (claude.effort !== undefined && !EFFORTS.includes(claude.effort))
    throw new Error(`${label} : effort inconnu « ${claude.effort} » (possibles : ${EFFORTS.join(', ')})`)
  checkForMod(claude, label)
}

export function listProfiles(root = CATALOG) {
  return readdirSync(join(root, 'profiles'))
    .filter(file => file.endsWith('.yaml'))
    .map(file => file.slice(0, -'.yaml'.length))
    .sort()
}

// Lays profiles over one another: lists and texts add up, each entry once, and the last one wins on the rest.
// A list none of them has stays absent, which means "keep everything".
function merge(profiles) {
  const merged = {}
  for (const field of [...LISTS, ...TEXTS]) {
    const lists = profiles.map(profile => profile[field]).filter(Boolean)
    if (lists.length > 0) merged[field] = [...new Set(lists.flat())]
  }
  const claude = Object.assign({}, ...profiles.map(profile => profile.claude))
  if (Object.keys(claude).length > 0) merged.claude = claude

  return merged
}

function readProfile(name, root, children = []) {
  const path = join(root, 'profiles', `${name}.yaml`)
  if (!PROFILE_NAME.test(name) || !existsSync(path)) throw new Error(`Profil inconnu : ${name}`)
  if (children.includes(name)) throw new Error(`« extends » tourne en rond : ${[...children, name].join(' → ')}`)
  const label = `profiles/${name}.yaml`
  const own = readYaml(path, label)
  check(own, label)
  const texts = Object.fromEntries(TEXTS.filter(field => own[field]?.trim()).map(field => [field, [own[field].trim()]]))
  const parents = own.extends ? [readProfile(own.extends, root, [...children, name])] : []

  return { ...merge([...parents, { ...own, system: undefined, instructions: undefined, ...texts, claude: own.targets?.claude }]), description: own.description }
}

/** Reads a profile with what it extends, or several combined: `prototypage+motion`. */
export function loadProfile(spec, root = CATALOG) {
  const names = [...new Set(spec.split('+'))]
  const profiles = names.map(name => readProfile(name, root))
  const profile = { name: names.join('+'), description: profiles.map(one => one.description).join(' + '), ...merge(profiles) }
  for (const field of TEXTS) if (profile[field]) profile[field] = profile[field].join('\n\n')

  return profile
}

/**
 * Where each skill comes from: a folder of a GitHub repository at one exact commit, a web page held to the exact
 * text that was read, or a folder of the catalogue itself.
 */
export function loadSources(root = CATALOG) {
  const sources = readYaml(join(root, 'sources.yaml'), 'sources.yaml')
  for (const [name, source] of Object.entries(sources)) {
    const label = `sources.yaml, ${name}`
    if (!/^[a-z0-9][\w.-]*$/i.test(name) || !isObject(source)) throw new Error(`${label} : source refusée`)
    if (source.page !== undefined) {
      refuseUnknown(source, ['page', 'sha256'], label)
      if (!/^https:\/\/[\w.-]+\/[\w./-]*$/.test(source.page)) throw new Error(`${label} : « page » doit être une adresse https`)
      if (!/^[0-9a-f]{64}$/.test(source.sha256)) throw new Error(`${label} : « sha256 » doit faire 64 caractères`)
      continue
    }
    refuseUnknown(source, ['repo', 'commit', 'path'], label)
    if (!/^[\w-][\w.-]*\/[\w-][\w.-]*$/.test(source.repo)) throw new Error(`${label} : « repo » doit être de la forme auteur/projet`)
    if (!/^[0-9a-f]{40}$/.test(source.commit)) throw new Error(`${label} : « commit » doit être un identifiant complet de 40 caractères`)
    if (!/^[\w.-]+(\/[\w.-]+)*$/.test(source.path) || source.path.split('/').includes('..')) throw new Error(`${label} : « path » refusé`)
  }

  const own = existsSync(join(root, 'skills')) ? readdirSync(join(root, 'skills')) : []
  for (const name of own) {
    if (sources[name]) throw new Error(`sources.yaml, ${name} : ce skill est déjà dans skills/`)
    sources[name] = { folder: join(root, 'skills', name) }
  }

  return sources
}
