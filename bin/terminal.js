/** The rows as text, for the command line. */
import { renamesIn } from '../src/litediff.js'

const SIGN = { add: '+', del: '−', ctx: ' ', merged: '±', moved: '↕', renamed: '≈', replaced: '→', indented: ' ', wrapped: ' ' }
const TITLE = { renamed: 'Renamed', replaced: 'Replaced' }
const NOTHING = 'reordered, nothing else changed'
/** A rename is told once: its old name shows on the first line, then the new one is enough. A replacement always shows both. */
const drawn = parts => parts.filter(p => p.t !== 'was' || p.first || p.as === 'replaced')
/** Where the spaces of an indented line came or went: `»` or `«`, in their place. Nothing to show for a line that has no room. */
const shown = parts => parts.flatMap((p, i) => {
  // a chevron takes the place of a space; before a tab it takes none, the tab still ends at the same column
  if (p.as === 'indent') return p.t === 'add' ? [{ t: 'chevron', text: '»' }, { t: 'same', text: p.text.replace(/^ /, '') }] : []
  if (parts[i + 1]?.as !== 'indent' || parts[i + 1].t !== 'del') return [p]
  const [cut, rest] = p.text.endsWith('\t') ? [-1, '\t'] : p.text.endsWith('  ') ? [-2, ' '] : []
  return cut ? [{ t: 'same', text: p.text.slice(0, cut) }, { t: 'chevron', text: '«' }, { t: 'same', text: rest }] : [p]
})
/** The rows to draw for a shifted block: `folded` one line, `edges` its first and last lines around it, `lines` all of them. */
const block = (r, indent) => indent === 'lines' || (indent === 'edges' && r.rows.length < 5) ? r.rows
  : indent === 'edges' ? [r.rows[0], { ...r, rows: r.rows.slice(1, -1) }, r.rows.at(-1)] : [r]
export const shiftedText = r => `${r.by > 0 ? '»' : '«'} ${r.rows.length} lines ${r.by > 0 ? 'indented' : 'outdented'}, nothing else changed`
const kindOf = r => r.t === 'mix' ? r.kind : r.t
const PLAIN = { add: s => `{+${s}+}`, del: s => `[-${s}-]`, was: s => `[~${s}~]`, now: s => `{~${s}~}` }
const paint = (...codes) => s => `\x1b[${codes.join(';')}m${s}\x1b[0m`
const COLOUR = { add: paint(30, 42), del: paint(9, 30, 41), was: paint(2, 9), now: paint(1, 34) }
const ROW = { add: paint(32), del: paint(31), hunk: paint(36), moved: paint(2) }
/** A diff is somebody else's text: none of its control characters reach the terminal. */
const clean = s => String(s).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '�')

/** @param {{ color?: boolean, open?: boolean, indent?: 'folded' | 'edges' | 'lines' }} options open: show what is inside every fold · indent: how a shifted block shows */
export function renderText(rows, { color = false, open = false, indent = 'folded' } = {}) {
  const mark = color ? COLOUR : PLAIN, whole = (kind, s) => color && ROW[kind] ? ROW[kind](s) : s
  const faint = s => color ? paint(2)(s) : s
  const no = n => String(n ?? '').padStart(4)
  const line = r => {
    if (r.t === 'hunk') return [whole('hunk', clean(r.text))]
    if (r.kind === 'indent') return block(r, open ? 'lines' : indent).flatMap(x => x.t === 'fold' ? [' '.repeat(12) + faint(shiftedText(x))] : line(x))
    if (r.t === 'fold') {
      const names = [...r.added.map(n => mark.add(clean(n.name))), ...r.removed.map(n => mark.del(clean(n.name))),
        ...r.changed.map(n => `${mark.now(clean(n.name))} (${clean(n.was.module)} → ${clean(n.module)})`)]
      return [`${' '.repeat(9)} › Imports  ${names.join(' ') || NOTHING}`, ...(open ? r.rows.flatMap(line) : [])]
    }
    const kind = kindOf(r), code = r.t === 'mix' ? (kind === 'indented' ? shown(r.parts) : drawn(r.parts)).map(p => p.t === 'chevron' ? faint(p.text) : mark[p.t] ? mark[p.t](clean(p.text)) : clean(p.text)).join('') : clean(r.text)
    return [`${no(r.old)} ${no(r.new)} ` + whole(kind, `${SIGN[kind]} ${code}`)]
  }
  const renames = renamesIn(rows).map(n => `${' '.repeat(9)} ${SIGN[n.as]} ${TITLE[n.as]}  ${mark.was(clean(n.was))} → ${mark.now(clean(n.now))} × ${n.count}`)
  return [...renames, ...rows.flatMap(line)].map(l => l.trimEnd()).join('\n')
}
