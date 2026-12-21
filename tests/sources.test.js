import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'

import { skillInPage } from '../src/sources.js'

const page = '<div class="tline" id="motion-md">---\n  name: motion\n  ---\n\n  Garde l&#x27;axe &lt;b&gt; &amp;amp;.</div><div>autre</div>'
const text = "---\nname: motion\n---\n\nGarde l'axe <b> &amp;.\n"
const sha256 = createHash('sha256').update(text).digest('hex')

test('a skill is read out of its page as its author wrote it', () => {
  assert.equal(skillInPage(page, 'motion', sha256), text)
})

test('a page that no longer holds the text that was read is refused', () => {
  assert.throws(() => skillInPage(page.replace('Garde', 'Efface'), 'motion', sha256), /changé/)
  assert.throws(() => skillInPage('<p>404</p>', 'motion', sha256), /plus/)
})
