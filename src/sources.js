import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const CACHE = join(homedir(), '.cockpit', 'sources')

/** Fetches one skill at its exact commit, once, and returns its folder. */
export function fetchSkill(name, { repo, commit, path }, cache = CACHE, host = 'https://github.com/') {
  const skill = join(cache, commit, name)
  if (existsSync(skill)) return skill

  mkdirSync(join(cache, commit), { recursive: true })
  const clone = mkdtempSync(join(cache, 'tmp-'))
  const git = (...args) => execFileSync('git', args, { cwd: clone, stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  try {
    git('init', '-q')
    git('sparse-checkout', 'set', '--no-cone', `/${path}/`)
    git('fetch', '-q', '--depth', '1', '--filter=blob:none', `${host}${repo}.git`, commit)
    git('remote', 'add', 'origin', `${host}${repo}.git`)
    git('config', 'remote.origin.promisor', 'true')
    git('checkout', '-q', commit)
    if (!existsSync(join(clone, path, 'SKILL.md'))) throw new Error(`pas de SKILL.md dans ${path}`)
    renameSync(join(clone, path), skill)
  } catch (error) {
    throw new Error(`Impossible de récupérer « ${name} » depuis ${repo} : ${String(error.stderr ?? '').trim() || error.message}`)
  } finally {
    rmSync(clone, { recursive: true, force: true })
  }

  return skill
}
