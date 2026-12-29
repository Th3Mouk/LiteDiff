#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { parseDiff, condense } from '../src/litediff.js'
import { renderText, renderHtml } from '../src/render.js'

const HELP = `The best possible diff for a human brain.

  git diff | litediff            read a diff in the terminal
  litediff change.diff           read a file
  git diff | litediff --html     write a page

  --open       show what is inside folded imports
  --raw        change nothing, to compare
  --color      keep the colours when the output is not a terminal (a pager)
  --no-color   no colours: {+added+} [-removed-] [~old name~]{~new name~}
`
const args = process.argv.slice(2), known = ['--html', '--open', '--raw', '--color', '--no-color', '--help', '-h', '--version']
const unknown = args.find(a => a.startsWith('-') && !known.includes(a)), file = args.find(a => !a.startsWith('-'))
const fail = message => { process.stderr.write(`litediff: ${message}\n`); process.exit(2) }
const read = from => { try { return readFileSync(from, 'utf8') } catch (e) { return fail(`cannot read ${from || 'the standard input'}: ${e.message}`) } }
process.stdout.on('error', e => { if (e.code === 'EPIPE') process.exit(0); throw e })   // `| head` closed the pipe

if (unknown) fail(`unknown option ${unknown}, see --help`)
if (args.includes('--version')) console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version)
else if (args.includes('--help') || args.includes('-h') || (!file && process.stdin.isTTY)) process.stdout.write(HELP)
else {
  const has = a => args.includes(a), open = has('--open')
  const color = !has('--no-color') && (has('--color') || (process.stdout.isTTY && !process.env.NO_COLOR))
  const files = parseDiff(read(file || 0).replace(/\x1b\[[\d;]*[mK]/g, ''))   // git colours what it sends to a pager
    .map(f => ({ ...f, title: (f.oldPath && f.oldPath !== f.path ? `${f.oldPath} → ` : '') + f.path, shown: has('--raw') ? f.rows : condense(f.rows, { path: f.path }) }))
  const safe = s => s.replace(/[\x00-\x1f\x7f-\x9f]/g, '�')
  if (has('--html')) {
    const css = readFileSync(new URL('../src/litediff.css', import.meta.url), 'utf8')
    const text = s => s.replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;')
    process.stdout.write(`<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><title>LiteDiff</title><style>${css}
body{margin:24px;font:14px system-ui}h2{font:600 14px ui-monospace,monospace;margin:28px 0 8px}</style>
${files.map(f => `<h2>${text(f.title)}</h2>${f.rows.length ? renderHtml(f.shown, { open }) : `<p>${text((f.notes || []).join(' · '))}</p>`}`).join('\n')}</html>\n`)
  } else {
    process.stdout.write(files.map(f => [color ? `\x1b[1m${safe(f.title)}\x1b[0m` : f.title, ...(f.notes || []).map(safe), f.rows.length ? renderText(f.shown, { color, open }) : ''].filter(Boolean).join('\n')).join('\n\n') + '\n')
  }
}
