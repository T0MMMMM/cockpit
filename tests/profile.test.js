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
  ['a loop of extends', 'description: x\nextends: mauvais', /mauvais/],
  ['broken YAML', 'description: [', /mauvais/],
  ['an empty file', '', /mauvais/],
])
  test(`refuses ${label}`, () => {
    assert.throws(() => loadProfile('mauvais', catalog({ 'profiles/mauvais.yaml': text })), reason)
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

test('every profile of the catalogue is valid and every skill it names can be fetched', () => {
  const sources = loadSources()
  assert.ok(listProfiles().length > 0)
  for (const name of listProfiles())
    for (const skill of loadProfile(name).skills ?? []) assert.ok(sources[skill], `${name} : ${skill} n'a pas de source`)
})
