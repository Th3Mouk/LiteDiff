import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { examples } from '../examples/index.js'
import { pages, fingerprint } from '../scripts/pages.js'
import { sourceRows } from './helpers.js'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

for (const e of examples) {
  test(`example ${e.name}: the text is the expected one`, () => {
    assert.equal(e.text, readFileSync(`${e.dir}expected.txt`, 'utf8'), 'run `npm run examples` and read what changed')
  })

  test(`example ${e.name}: the diff goes from before to after`, () => {
    for (const [side, without] of [['before', 'add'], ['after', 'del']]) {
      const lines = readFileSync(`${e.dir}${side}.${e.ext}`, 'utf8').split('\n')
      for (const r of e.file.rows.filter(r => r.t !== 'hunk' && r.t !== without)) assert.equal(r.text, lines[(side === 'before' ? r.old : r.new) - 1])
    }
  })

  test(`example ${e.name}: no line is lost`, () => {
    const back = sourceRows(e.rows)
    assert.equal(back.length, e.file.rows.length)
    assert.deepEqual(new Set(back), new Set(e.file.rows))
  })
}

test('the pictures show what LiteDiff does today', () => {
  const made = JSON.parse(read('../assets/made-from.json'))
  assert.deepEqual(made, Object.fromEntries(pages.map(p => [p.file, fingerprint(p.html)])), 'run `npm run screenshots`')
})

test('the README and the documentation show pictures and pages that exist', () => {
  const texts = ['../README.md', ...readdirSync(new URL('../docs/', import.meta.url)).map(f => `../docs/${f}`)].map(read).join('\n')
  for (const [, page] of texts.matchAll(/\((?:docs\/)?([\w-]+\.md)(?:#[\w-]+)?\)/g)) assert.ok(existsSync(new URL(page === 'CONTRIBUTING.md' ? `../${page}` : `../docs/${page}`, import.meta.url)), page)
  const shown = [...texts.matchAll(/assets\/([\w-]+\.png)/g)].map(m => m[1])
  assert.ok(shown.length)
  for (const file of shown) assert.ok(existsSync(new URL(`../assets/${file}`, import.meta.url)), file)
})
