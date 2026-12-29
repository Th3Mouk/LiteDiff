/** The rows as text, for the command line. */
import { renamesIn } from '../src/litediff.js'

const SIGN = { add: '+', del: '−', ctx: ' ', merged: '±', moved: '↕', renamed: '≈', replaced: '→' }
const TITLE = { renamed: 'Renamed', replaced: 'Replaced' }
const NOTHING = 'reordered, nothing else changed'
/** A rename is learnt once: its old name shows on the first line, then the new one is enough. A replacement always shows both. */
const learner = () => {
  const known = new Set()
  return parts => parts.filter(p => p.t !== 'was' || p.as === 'replaced' || (!known.has(p.text) && known.add(p.text)))
}
const kindOf = r => r.t === 'mix' ? r.kind : r.t
const flat = rows => rows.flatMap(r => r.t === 'fold' ? r.rows : [r])

const PLAIN = { add: s => `{+${s}+}`, del: s => `[-${s}-]`, was: s => `[~${s}~]`, now: s => `{~${s}~}` }
const paint = (...codes) => s => `\x1b[${codes.join(';')}m${s}\x1b[0m`
const COLOUR = { add: paint(30, 42), del: paint(9, 30, 41), was: paint(2, 9), now: paint(1, 34) }
const ROW = { add: paint(32), del: paint(31), hunk: paint(36), moved: paint(2) }
/** A diff is somebody else's text: none of its control characters reach the terminal. */
const clean = s => String(s).replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '�')

/** @param {{ color?: boolean, open?: boolean }} options open: show what is inside folded imports */
export function renderText(rows, { color = false, open = false } = {}) {
  const mark = color ? COLOUR : PLAIN, whole = (kind, s) => color && ROW[kind] ? ROW[kind](s) : s
  const learn = learner()
  const no = n => String(n ?? '').padStart(4)
  const line = r => {
    if (r.t === 'hunk') return [whole('hunk', clean(r.text))]
    if (r.t === 'fold') {
      const names = [...r.added.map(n => mark.add(clean(n.name))), ...r.removed.map(n => mark.del(clean(n.name))),
        ...r.changed.map(n => `${mark.now(clean(n.name))} (${clean(n.was.module)} → ${clean(n.module)})`)]
      return [`${' '.repeat(9)} › Imports  ${names.join(' ') || NOTHING}`, ...(open ? r.rows.flatMap(line) : [])]
    }
    const kind = kindOf(r), code = r.t === 'mix' ? learn(r.parts).map(p => mark[p.t] ? mark[p.t](clean(p.text)) : clean(p.text)).join('') : clean(r.text)
    return [`${no(r.old)} ${no(r.new)} ` + whole(kind, `${SIGN[kind]} ${code}`)]
  }
  const renames = renamesIn(flat(rows)).map(n => `${' '.repeat(9)} ${SIGN[n.as]} ${TITLE[n.as]}  ${mark.was(clean(n.was))} → ${mark.now(clean(n.now))} × ${n.count}`)
  return [...renames, ...rows.flatMap(line)].map(l => l.trimEnd()).join('\n')
}
