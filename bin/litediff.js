#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { parseDiff, condense } from '../src/litediff.js'
import { renderText } from './terminal.js'

const HELP = `The best possible diff for a human brain.

  git diff | litediff            read a diff in the terminal
  litediff change.diff           read a file
  git diff | litediff --json     the rows of every file, for your own interface

  --open       show what is inside every fold
  --indent=…   a block that only moved sideways: folded (default), edges (its first and last lines), lines (all)
  --raw        change nothing, to compare
  --color      keep the colours when the output is not a terminal (a pager)
  --no-color   no colours: {+added+} [-removed-] [~old name~]{~new name~}
`
const args = process.argv.slice(2), known = ['--json', '--open', '--raw', '--color', '--no-color', '--help', '-h', '--version']
const INDENT = ['folded', 'edges', 'lines'], indent = args.findLast(a => a.startsWith('--indent='))?.slice(9) ?? 'folded'
const unknown = args.find(a => a.startsWith('-') && !known.includes(a) && !a.startsWith('--indent=')), file = args.find(a => !a.startsWith('-'))
const fail = message => { process.stderr.write(`litediff: ${message}\n`); process.exit(2) }
const read = from => { try { return readFileSync(from, 'utf8') } catch (e) { return fail(`cannot read ${from || 'the standard input'}: ${e.message}`) } }
process.stdout.on('error', e => { if (e.code === 'EPIPE') process.exit(0); throw e })   // `| head` closed the pipe

if (unknown) fail(`unknown option ${unknown}, see --help`)
if (!INDENT.includes(indent)) fail(`--indent is one of ${INDENT.join(', ')}`)
if (args.includes('--version')) console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)
else if (args.includes('--help') || args.includes('-h') || (!file && process.stdin.isTTY)) process.stdout.write(HELP)
else {
  const has = a => args.includes(a), open = has('--open')
  const color = !has('--no-color') && (has('--color') || (process.stdout.isTTY && !process.env.NO_COLOR))
  const files = parseDiff(read(file || 0).replace(/\x1b\[[\d;]*[mK]/g, ''))   // git colours what it sends to a pager
    .map(f => ({ ...f, title: (f.oldPath && f.oldPath !== f.path ? `${f.oldPath} → ` : '') + f.path, shown: has('--raw') ? f.rows : condense(f.rows, { path: f.path }) }))
  const safe = s => s.replace(/[\x00-\x1f\x7f-\x9f]/g, '�')
  if (has('--json')) process.stdout.write(JSON.stringify(files.map(f => ({ path: f.path, oldPath: f.oldPath, notes: f.notes, rows: f.shown }))) + '\n')
  else {
    process.stdout.write(files.map(f => [color ? `\x1b[1m${safe(f.title)}\x1b[0m` : f.title, ...(f.notes || []).map(safe), f.rows.length ? renderText(f.shown, { color, open, indent }) : ''].filter(Boolean).join('\n')).join('\n\n') + '\n')
  }
}
