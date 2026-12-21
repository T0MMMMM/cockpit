import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { loadProfile } from '../src/profile.js'

const SCRIPT = fileURLToPath(new URL('../bin/cockpit.js', import.meta.url))

// A `claude` that, like the real one, lists as disabled the plugins the settings of its folder turn off.
const CLAUDE = `
const fs = require('fs')
const path = '.claude/settings.local.json'
const off = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')).enabledPlugins ?? {} : {}
const ids = ['superpowers@claude-plugins-official', 'autre@officiel']
console.log(JSON.stringify(ids.map(id => ({ id, scope: 'user', enabled: off[id] !== false }))))
`

function account() {
  const root = mkdtempSync(join(tmpdir(), 'cockpit-cli-'))
  for (const folder of ['bin', 'project', 'config/skills']) mkdirSync(join(root, folder), { recursive: true })
  writeFileSync(join(root, 'bin/stub.cjs'), CLAUDE)
  writeFileSync(join(root, 'bin/claude.cmd'), '@node "%~dp0stub.cjs" %*\r\n')
  writeFileSync(join(root, 'bin/claude'), '#!/bin/sh\nexec node "$(dirname "$0")/stub.cjs" "$@"\n')
  chmodSync(join(root, 'bin/claude'), 0o755)
  // All that the profile names is there already: nothing is downloaded.
  for (const skill of [...loadProfile('code').skills, 'perso']) {
    mkdirSync(join(root, 'config/skills', skill))
    writeFileSync(join(root, 'config/skills', skill, 'SKILL.md'), 'x')
  }
  writeFileSync(join(root, 'config/.claude.json'), JSON.stringify({ mcpServers: { antigravity: {} } }))
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(root, 'config') }
  const pathKey = Object.keys(env).find(key => key.toUpperCase() === 'PATH')
  env[pathKey] = join(root, 'bin') + delimiter + env[pathKey]
  const project = join(root, 'project')

  return {
    project,
    settings: () => JSON.parse(readFileSync(join(project, '.claude/settings.local.json'), 'utf8')),
    cockpit: (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: project, env, encoding: 'utf8', input: '' }),
  }
}

test('one profile after another cuts all it should, then off cleans up', () => {
  const { project, settings, cockpit } = account()
  assert.equal(cockpit('use', 'code', '--yes').status, 0)
  assert.deepEqual(settings().enabledPlugins, { 'superpowers@claude-plugins-official': false, 'autre@officiel': false })
  assert.deepEqual(settings().skillOverrides, { perso: 'off' })
  assert.equal(cockpit('use', 'leger', '--yes').status, 0)
  assert.deepEqual(settings().enabledPlugins, { 'superpowers@claude-plugins-official': false, 'autre@officiel': false })
  assert.deepEqual(settings().deniedMcpServers, [{ serverName: 'antigravity' }])
  assert.match(cockpit('status').stdout, /leger/)
  assert.equal(cockpit('off').status, 0)
  assert.equal(existsSync(join(project, '.claude')), false)
})

test('profiles are combined, named apart or with a +', () => {
  const { cockpit } = account()
  for (const names of [['code', 'leger'], ['code+leger']]) {
    assert.equal(cockpit('use', ...names, '--yes').status, 0)
    assert.match(cockpit('status').stdout, /code\+leger/)
  }
})

test('nothing is applied without a confirmation', () => {
  const { project, cockpit } = account()
  assert.equal(cockpit('use', 'code').status, 1)
  assert.equal(existsSync(join(project, '.claude')), false)
})

test('an unknown profile or command fails', () => {
  const { cockpit } = account()
  assert.equal(cockpit('use', 'inconnu', '--yes').status, 1)
  assert.equal(cockpit('lancer').status, 1)
})
