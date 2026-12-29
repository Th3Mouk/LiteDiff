/** `npm run examples`: git makes the diffs again, then LiteDiff its texts. Read what changed before you commit it. */
import { readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

if (process.argv[2] !== 'texts') {
  // the examples read their diff when they load: write the diffs first, then start again
  const root = fileURLToPath(new URL('../examples/', import.meta.url))
  for (const name of readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
    const dir = `${root}${name}/`, ext = readdirSync(dir).find(f => f.startsWith('before')).split('.').pop()
    let diff = ''
    try { execFileSync('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', '--diff-algorithm=myers', `before.${ext}`, `after.${ext}`], { cwd: dir, encoding: 'utf8' }) } catch (e) { diff = e.stdout }
    if (!diff) throw new Error(`${name}: before and after are the same`)
    writeFileSync(`${dir}change.diff`, diff.replace(/^index .*\n/m, '').replaceAll(`before.${ext}`, `${name}.${ext}`).replaceAll(`after.${ext}`, `${name}.${ext}`))
  }
  execFileSync(process.execPath, [fileURLToPath(import.meta.url), 'texts'], { stdio: 'inherit' })
} else {
  const { examples } = await import('../examples/index.js')
  for (const e of examples) writeFileSync(`${e.dir}expected.txt`, e.text)
  console.log(`${examples.length} examples written`)
}
