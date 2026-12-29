/** `dist/litediff.global.js`: the same code as one `LiteDiff` constant, for a script tag or a page that cannot import. Made by `npm pack`. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function page() {
  const at = path => readFileSync(new URL(path, import.meta.url), 'utf8'), code = at('../src/litediff.js')
  const names = [...code.matchAll(/^export function (\w+)/gm)].map(m => m[1])
  return `/*! LiteDiff ${JSON.parse(at('../package.json')).version}, MIT, https://github.com/Th3Mouk/LiteDiff */
const LiteDiff = (() => {
${code.replace(/^export /gm, '').trim()}

return { ${names.join(', ')} }
})()
`
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(new URL('../dist/', import.meta.url), { recursive: true })
  writeFileSync(new URL('../dist/litediff.global.js', import.meta.url), page())
}
