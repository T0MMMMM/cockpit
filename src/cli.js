import { homedir } from 'node:os'
import { resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'

import { readInstalled } from './installed.js'
import { listProfiles, loadProfile, loadSources } from './profile.js'
import { activeState, applyProfile, planProfile, removeProfile } from './project.js'
import { fetchSkills } from './sources.js'

const HELP = `cockpit : choisir un profil pour ce dossier, avant de lancer une session

  cockpit list            les profils disponibles
  cockpit show <profil>   ce qu'un profil contient
  cockpit use <profil>    applique un profil à ce dossier (--yes : sans confirmation)
                          plusieurs se combinent : cockpit use prototypage motion
  cockpit status          le profil de ce dossier
  cockpit off             retire le profil`

const row = (label, value) => console.log(`  ${label.padEnd(17)}${value}`)
const origin = source => (source.repo ? `github.com/${source.repo}` : (source.page ?? 'cockpit'))
const names = list => (list === undefined ? 'tous' : list.join(', ') || 'aucun')

function show(profile) {
  console.log(`${profile.name} : ${profile.description}`)
  row('Skills', names(profile.skills))
  row('Plugins', names(profile.plugins))
  row('MCP', names(profile.mcp))
  if (profile.claude?.model) row('Modèle', profile.claude.model)
  if (profile.claude?.effort) row('Effort', profile.claude.effort)
  for (const { provider, model, count, effort } of profile.claude?.workers ?? []) row('Workers', `${count} ${provider} (${[model, effort].filter(Boolean).join(', ')})`)
  if (profile.claude?.compaction) row('Compaction', `à ${profile.claude.compaction.threshold} % du contexte`)
  for (const [label, text] of [
    ['Prompt système', profile.system],
    ['Instructions', profile.instructions],
  ])
    if (text) console.log(`\n  ${label}\n${text.replace(/^/gm, '  | ')}`)
}

function showChanges(plan, sources) {
  console.log('\nDans ce dossier :')
  for (const [label, list] of [
    ['Skills', plan.cut.skills],
    ['Plugins', plan.cut.plugins],
    ['MCP', plan.cut.servers],
  ])
    if (list.length > 0) row(`${label} coupés`, ` ${list.join(', ')}`)
  for (const skill of plan.downloads) row('À télécharger', ` ${skill} (${origin(sources[skill])})`)
  if (plan.missingPlugins.length > 0) {
    console.log('\nPas installés chez toi, le profil marchera sans :')
    // Without a marketplace named, there is nowhere to send the person to.
    for (const id of plan.missingPlugins) console.log(`  plugin ${id}${id.includes('@') ? `   claude plugin install ${id}` : ''}`)
  }
  if (plan.missingServers.length > 0) console.log(`\nMCP absents chez toi : ${plan.missingServers.join(', ')}`)
  if (plan.needsMod) console.log('\nWorkers et compaction demandent le mod : github.com/T0MMMMM/a-better-claude-life-mod')
}

async function confirm(question) {
  if (!process.stdin.isTTY) throw new Error('Pas de terminal pour confirmer : relis avec « cockpit show », puis ajoute --yes')
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await prompt.question(question)
  prompt.close()

  return /^(o|oui|y|yes)$/i.test(answer.trim())
}

async function use(folder, name, isConfirmed) {
  if (folder === resolve(homedir())) throw new Error("C'est ton dossier personnel : place-toi d'abord dans un projet")
  const profile = loadProfile(name)
  const sources = loadSources()
  const plan = planProfile(folder, profile, readInstalled())
  const unknown = plan.downloads.find(skill => !sources[skill])
  if (unknown) throw new Error(`Le skill « ${unknown} » n'a pas de source dans sources.yaml`)
  show(profile)
  showChanges(plan, sources)
  if (!isConfirmed && !(await confirm('\nAppliquer ? [o/N] '))) return console.log('Rien n’a changé.')

  const { fetched, failures } = await fetchSkills(plan.downloads, sources)
  if (failures.length > 0 && Object.keys(fetched).length === 0) throw new Error(failures.join('\n'))
  applyProfile(folder, { ...plan, downloads: Object.keys(fetched) }, fetched)
  // One author gone must not cost the person the rest of the profile.
  if (failures.length > 0) console.log(`\n${failures.join('\n')}\nLe profil est appliqué sans. Relance « use » pour réessayer.`)
  console.log(`\nProfil ${profile.name} appliqué. Il vaut pour les prochaines sessions ouvertes dans ce dossier.`)
}

function off(folder) {
  const { profile, kept } = removeProfile(folder)
  if (!profile) return console.log('Aucun profil dans ce dossier.')
  console.log(`Profil ${profile} retiré.`)
  if (kept.length > 0) console.log(`Gardés, car modifiés depuis : ${kept.join(', ')}`)
}

export async function run(args) {
  const isConfirmed = args.includes('--yes')
  const [command, ...rest] = args.filter(arg => arg !== '--yes')
  const name = rest.join('+')
  const folder = process.cwd()
  if (rest.length > 0 && !['show', 'use'].includes(command)) throw new Error(`Argument en trop : ${rest[0]}`)
  if (['show', 'use'].includes(command) && !name) throw new Error(`Quel profil ? cockpit ${command} <${listProfiles().join('|')}>`)

  switch (command) {
    case 'list': {
      const active = activeState(folder)?.profile.split('+') ?? []
      for (const one of listProfiles()) row(one, `  ${loadProfile(one).description}${active.includes(one) ? ' (actif ici)' : ''}`)
      break
    }
    case 'show':
      show(loadProfile(name))
      break
    case 'use':
      await use(folder, name, isConfirmed)
      break
    case 'status':
      console.log(activeState(folder) ? `Profil actif : ${activeState(folder).profile}` : 'Aucun profil dans ce dossier.')
      break
    case 'off':
      off(folder)
      break
    case undefined:
    case 'help':
    case '--help':
      console.log(HELP)
      break
    default:
      throw new Error(`Commande inconnue : ${command}\n\n${HELP}`)
  }
}
