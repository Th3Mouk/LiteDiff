import { condense, parsePatch } from '../src/litediff.js'

export const inside = rows => rows.flatMap(r => r.t === 'fold' ? r.rows : [r])
export const sourceRows = rows => inside(rows).flatMap(r => r.from || [r])
/** A patch of one hunk from its lines. */
export const patch = (...lines) => {
  const count = s => lines.filter(l => l[0] === ' ' || l[0] === s).length
  return `@@ -1,${count('-')} +1,${count('+')} @@\n${lines.join('\n')}`
}
export const run = (path, lines, options) => condense(parsePatch(patch(...lines)), { path, ...options })
export const kinds = rows => inside(rows).filter(r => r.t !== 'hunk').map(r => r.kind || r.t)
export const code = r => r.parts.map(p => p.t === 'same' ? p.text : `<${p.t}:${p.text}>`).join('')
