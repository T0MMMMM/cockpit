// Fetches every skill of sources.yaml afresh: an author can move or delete one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { loadSources } from '../src/profile.js'
import { fetchSkill } from '../src/sources.js'

const cache = mkdtempSync(join(tmpdir(), 'cockpit-sources-'))
for (const [name, source] of Object.entries(loadSources())) {
  try {
    fetchSkill(name, source, cache)
    console.log(`ok     ${name}`)
  } catch (error) {
    console.log(`ÉCHEC  ${error.message}`)
    process.exitCode = 1
  }
}
rmSync(cache, { recursive: true, force: true })
