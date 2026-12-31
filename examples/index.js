/** The examples of the README, played again by the tests and the screenshots: `before` and `after` are real files, git makes the diff. */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseDiff, condense } from '../src/litediff.js'
import { renderText } from '../bin/terminal.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const TITLES = {
  renames: 'A variable gets a better name', replaced: 'A component gives way to another one', indented: 'A condition goes around a block', outdented: 'A condition becomes an early return', wrapped: 'A line is cut into several', joined: 'Several lines become one', imports: 'Imports gain and lose names',
  'moved-imports': 'Imports change places', php: 'PHP', python: 'Python', go: 'Go', rust: 'Rust', kept: 'What stays as it was',
}

export const examples = Object.entries(TITLES).map(([name, title]) => {
  const dir = `${here}${name}/`, ext = readdirSync(dir).find(f => f.startsWith('before')).split('.').pop()
  const file = parseDiff(readFileSync(`${dir}change.diff`, 'utf8'))[0]
  const options = { path: file.path, oldText: readFileSync(`${dir}before.${ext}`, 'utf8'), newText: readFileSync(`${dir}after.${ext}`, 'utf8') }
  const rows = condense(file.rows, options)
  return { name, title, dir, ext, file, rows, options, text: renderText(rows, { open: true }) + '\n' }
})
