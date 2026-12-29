import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = p => fileURLToPath(new URL(p, import.meta.url)), diff = readFileSync(path('../examples/renames/change.diff'), 'utf8')
const cli = (args, input = '') => spawnSync(process.execPath, [path('../bin/litediff.js'), ...args], { input, encoding: 'utf8' })

test('reads a pipe, a file, and what git colours for a pager', () => {
  const piped = cli([], diff)
  assert.equal(piped.status, 0)
  assert.match(piped.stdout, /≈ Renamed {2}\[~data~\] → \{~profile~\} × 6/)
  assert.equal(cli([path('../examples/renames/change.diff')]).stdout, piped.stdout)
  assert.equal(cli([], diff.replace(/^-.*/gm, '\x1b[31m$&\x1b[m')).stdout, piped.stdout)
})

test('--color, --raw, --json', () => {
  assert.match(cli(['--color'], diff).stdout, /\x1b\[/)
  assert.doesNotMatch(cli(['--raw'], diff).stdout, /Renamed/)
  const [file] = JSON.parse(cli(['--json'], diff).stdout)
  assert.equal(file.path, 'renames.ts')
  assert.equal(file.rows.filter(r => r.kind === 'renamed').length, 6)
})

test('--indent chooses how a shifted block shows', () => {
  const lines = option => cli([option, path('../examples/indented/change.diff')]).stdout.split('\n').length
  assert.deepEqual(['--indent=folded', '--indent=edges', '--indent=lines'].map(lines), [14, 16, 22])
  assert.equal(cli(['--indent=none'], diff).status, 2)
})

test('says what is wrong', () => {
  assert.equal(cli(['--colour'], diff).status, 2)
  assert.match(cli(['nowhere.diff']).stderr, /cannot read nowhere\.diff/)
})
