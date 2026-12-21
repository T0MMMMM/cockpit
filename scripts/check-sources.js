// Fetches every skill of sources.yaml afresh: an author can move or delete one.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { loadSources } from '../src/profile.js'
import { fetchSkills } from '../src/sources.js'

const cache = mkdtempSync(join(tmpdir(), 'cockpit-sources-'))
const sources = loadSources()
const { fetched, failures } = await fetchSkills(Object.keys(sources), sources, cache)
console.log(`${Object.keys(fetched).length} skills récupérés`)
for (const failure of failures) console.log(`ÉCHEC  ${failure}`)
if (failures.length > 0) process.exitCode = 1
rmSync(cache, { recursive: true, force: true })
