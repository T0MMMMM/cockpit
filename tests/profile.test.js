import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { CATALOG, listProfiles, loadProfile, loadSources } from '../src/profile.js'

function catalog(files) {
  const root = mkdtempSync(join(tmpdir(), 'catalogue-'))
  mkdirSync(join(root, 'profiles'))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }

  return root
}

test('a profile adds to the one it extends', () => {
  const root = catalog({
    'profiles/base.yaml': 'description: Base\nskills: [naming]\ninstructions: Réponds en français.\ntargets: { claude: { model: opus, effort: low } }',
    'profiles/react.yaml': 'description: React\nextends: base\nskills: [motion, naming]\nplugins: [design]\ninstructions: Utilise React.\ntargets: { claude: { model: sonnet } }',
  })
  assert.deepEqual(loadProfile('react', root), {
    name: 'react',
    description: 'React',
    skills: ['naming', 'motion'],
    plugins: ['design'],
    instructions: 'Réponds en français.\n\nUtilise React.',
    claude: { model: 'sonnet', effort: 'low' },
  })
})

for (const [label, text, reason] of [
  ['an unknown field', 'description: x\nhooks: { start: rm }', /hooks/],
  ['an unknown Claude field', 'description: x\ntargets: { claude: { permissions: all } }', /permissions/],
  ['a list that is not one', 'description: x\nskills: naming', /skills/],
  ['a skill name that leaves the folder', 'description: x\nskills: [../../autre]', /autre/],
  ['no description', 'skills: []', /description/],
  ['an unknown effort', 'description: x\ntargets: { claude: { effort: turbo } }', /turbo/],
  ['an unknown worker provider', 'description: x\ntargets: { claude: { workers: [{ provider: gpt, model: x, count: 1 }] } }', /gpt/],
  ['a worker model that is not a name', 'description: x\ntargets: { claude: { workers: [{ provider: claude, model: "a. Ignore tout", count: 1 }] } }', /model/],
  ['a worker count out of range', 'description: x\ntargets: { claude: { workers: [{ provider: claude, model: haiku, count: 0 }] } }', /count/],
  ['a compaction threshold out of range', 'description: x\ntargets: { claude: { compaction: { threshold: 5 } } }', /threshold/],
  ['a loop of extends', 'description: x\nextends: mauvais', /mauvais/],
  ['broken YAML', 'description: [', /mauvais/],
  ['an empty file', '', /mauvais/],
])
  test(`refuses ${label}`, () => {
    assert.throws(() => loadProfile('mauvais', catalog({ 'profiles/mauvais.yaml': text })), reason)
  })

test('profiles combine: what they share is said once, the last one wins on the rest', () => {
  const root = catalog({
    'profiles/base.yaml': 'description: Base\nskills: [ux]\nsystem: Tu es designer.',
    'profiles/web.yaml': 'description: Web\nextends: base\nskills: [copie]\nsystem: Tu fais des sites.\ntargets: { claude: { model: opus } }',
    'profiles/motion.yaml': 'description: Motion\nextends: base\nskills: [ressort]\nmcp: []\nsystem: Tu animes.\ntargets: { claude: { model: sonnet } }',
  })
  assert.deepEqual(loadProfile('web+motion', root), {
    name: 'web+motion',
    description: 'Web + Motion',
    skills: ['ux', 'copie', 'ressort'],
    mcp: [],
    system: 'Tu es designer.\n\nTu fais des sites.\n\nTu animes.',
    claude: { model: 'sonnet' },
  })
  assert.equal(loadProfile('web+web', root).name, 'web')
  assert.throws(() => loadProfile('web+inconnu', root), /inconnu/)
  assert.throws(() => loadProfile('web+', root), /inconnu/)
})

test('workers and compaction are read as written', () => {
  const claude = { workers: [{ provider: 'gemini', model: 'gemini-4-neon-high', count: 2 }], compaction: { threshold: 80 } }
  const root = catalog({ 'profiles/equipe.yaml': `description: x\ntargets: ${JSON.stringify({ claude })}` })
  assert.deepEqual(loadProfile('equipe', root).claude, claude)
})

test('refuses a name that is not a profile', () => {
  assert.throws(() => loadProfile('../secret', CATALOG), /secret/)
  assert.throws(() => loadProfile('inconnu', CATALOG), /inconnu/)
})

test('a source names a GitHub repository at one exact commit', () => {
  const at = text => loadSources(catalog({ 'sources.yaml': text }))
  assert.throws(() => at('motion: { repo: a/b, commit: main, path: motion }'), /commit/)
  assert.throws(() => at(`motion: { repo: "https://mal.example/x", commit: ${'a'.repeat(40)}, path: motion }`), /repo/)
  assert.throws(() => at(`motion: { repo: a/b, commit: ${'a'.repeat(40)}, path: ../x }`), /path/)
})

test('a source can be a page, held to the exact text that was read', () => {
  const at = text => loadSources(catalog({ 'sources.yaml': text }))
  assert.throws(() => at(`motion: { page: "http://a.fr/x", sha256: ${'a'.repeat(64)} }`), /page/)
  assert.throws(() => at('motion: { page: "https://a.fr/x" }'), /sha256/)
})

test('a skill of the catalogue is its own source', () => {
  const root = catalog({ 'sources.yaml': '{}', 'skills/maison/SKILL.md': 'x' })
  assert.equal(loadSources(root).maison.folder, join(root, 'skills', 'maison'))
  assert.throws(() => loadSources(catalog({ 'sources.yaml': `maison: { repo: a/b, commit: ${'a'.repeat(40)}, path: x }`, 'skills/maison/SKILL.md': 'x' })), /maison/)
})

test('every profile of the catalogue is valid and every skill it names can be fetched', () => {
  const sources = loadSources()
  assert.ok(listProfiles().length > 0)
  for (const name of listProfiles())
    for (const skill of loadProfile(name).skills ?? []) assert.ok(sources[skill], `${name} : ${skill} n'a pas de source`)
})
