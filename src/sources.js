import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'

const CACHE = join(homedir(), '.cockpit', 'sources')
const ENTITIES = { lt: '<', gt: '>', quot: '"', '#x27': "'", '#39': "'", amp: '&' }

/** The skill a page shows in its `<name>-md` element, refused unless it is word for word the one that was read. */
export function skillInPage(html, name, sha256) {
  const shown = html.match(new RegExp(`id="${name}-md">([^]*?)</div>`))?.[1]
  if (shown === undefined) throw new Error("la page ne le montre plus")
  const text = `${shown.replace(/&(lt|gt|quot|#x27|#39|amp);/g, (_, entity) => ENTITIES[entity]).replace(/^ {2}/gm, '').trim()}\n`
  if (createHash('sha256').update(text).digest('hex') !== sha256) throw new Error('la page a changé depuis sa relecture')

  return text
}

async function fromPage(name, { page, sha256 }, folder) {
  const response = await fetch(page, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`réponse ${response.status}`)
  writeFileSync(join(folder, 'SKILL.md'), skillInPage(await response.text(), name, sha256))

  return folder
}

async function fromGit({ repo, commit, path }, clone, host) {
  const git = (...args) => promisify(execFile)('git', args, { cwd: clone, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
  await git('init', '-q')
  await git('sparse-checkout', 'set', '--no-cone', path === '.' ? '/*' : `/${path}/`)
  await git('fetch', '-q', '--depth', '1', '--filter=blob:none', `${host}${repo}.git`, commit)
  await git('remote', 'add', 'origin', `${host}${repo}.git`)
  await git('config', 'remote.origin.promisor', 'true')
  await git('checkout', '-q', commit)
  if (!existsSync(join(clone, path, 'SKILL.md'))) throw new Error(`pas de SKILL.md dans ${path}`)

  rmSync(join(clone, '.git'), { recursive: true, force: true })

  return join(clone, path)
}

// Windows holds a folder for a moment after git leaves it, and another session may have put the skill there first.
export async function settle(from, to) {
  for (let left = 10; !existsSync(to); left--) {
    try {
      renameSync(from, to)
    } catch (error) {
      if (left === 0) throw error
      await wait(200)
    }
  }
}

/** Fetches one skill exactly as it was read, once, and returns its folder. */
export async function fetchSkill(name, source, cache = CACHE, host = 'https://github.com/') {
  const version = source.commit ?? source.sha256
  const skill = join(cache, version, name)
  if (existsSync(skill)) return skill

  mkdirSync(join(cache, version), { recursive: true })
  const work = mkdtempSync(join(cache, 'tmp-'))
  try {
    await settle(source.page ? await fromPage(name, source, work) : await fromGit(source, work, host), skill)
  } catch (error) {
    throw new Error(`Impossible de récupérer « ${name} » depuis ${source.page ?? source.repo} : ${String(error.stderr ?? '').trim() || error.message}`)
  } finally {
    rmSync(work, { recursive: true, force: true, maxRetries: 5 })
  }

  return skill
}

/** Fetches several skills, a few at a time, each tried three times: GitHub cuts connections when too many are open. */
export async function fetchSkills(names, sources, cache = CACHE) {
  const fetched = {}
  const failures = []
  const waiting = [...names]
  async function work() {
    for (let name = waiting.shift(); name !== undefined; name = waiting.shift()) {
      const attempt = () => fetchSkill(name, sources[name], cache)
      try {
        fetched[name] = await attempt().catch(() => wait(1000).then(attempt)).catch(() => wait(3000).then(attempt))
      } catch (error) {
        failures.push(error.message)
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, work))

  return { fetched, failures }
}
