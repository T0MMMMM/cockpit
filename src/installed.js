import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

const readJson = path => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {})

// The servers a plugin brings, as Claude Code names them.
function pluginServers(name, folder) {
  const inner = readJson(join(folder, '.mcp.json'))
  const declared = readJson(join(folder, '.claude-plugin/plugin.json')).mcpServers
  const servers = { ...(inner.mcpServers ?? inner), ...(typeof declared === 'object' ? declared : {}) }

  return Object.keys(servers).map(server => `plugin:${name}:${server}`)
}

function installedPlugins() {
  let listed
  try {
    // Asked away from the project: there, those the active profile cut would read as disabled.
    listed = JSON.parse(execSync('claude plugin list --json', { cwd: tmpdir(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch {
    throw new Error('« claude plugin list » ne répond pas : installe Claude Code en ligne de commande, ou mets-le à jour')
  }
  const plugins = new Map()
  for (const { id, enabled, projectPath, installPath } of listed) {
    if (!enabled || projectPath) continue
    const name = id.split('@')[0]
    plugins.set(id, { id, name, servers: installPath ? pluginServers(name, installPath) : [] })
  }

  return [...plugins.values()]
}

/** What Claude Code loads for this account in every folder. What the project itself brings is not listed. */
export function readInstalled() {
  const custom = process.env.CLAUDE_CONFIG_DIR
  const skillsFolder = join(custom ?? join(homedir(), '.claude'), 'skills')
  const skills = existsSync(skillsFolder) ? readdirSync(skillsFolder).filter(name => existsSync(join(skillsFolder, name, 'SKILL.md'))) : []
  const account = readJson(join(custom ?? homedir(), '.claude.json'))

  return { skills, plugins: installedPlugins(), servers: Object.keys(account.mcpServers ?? {}) }
}
