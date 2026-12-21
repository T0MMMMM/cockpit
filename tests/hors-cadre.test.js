import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('../skills/hors-cadre/tirage.mjs', import.meta.url))
const draw = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' })

test('a draw is random, and its seed gives it back', () => {
  const first = draw('4').stdout
  assert.notEqual(draw('4').stdout, first)
  assert.equal(draw('4', first.match(/graine (\d+)/)[1]).stdout, first)
})

test('no source comes twice in a draw', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sources = [...draw('8', String(seed)).stdout.matchAll(/Source : (.*)/g)].map(match => match[1])
    assert.equal(new Set(sources).size, 8)
  }
})

test('a count out of range is refused', () => {
  for (const count of ['0', '99', 'x']) assert.equal(draw(count).status, 1)
})
