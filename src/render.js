/** Two ways to show condensed rows: HTML for a page (with litediff.css), text for a terminal. */
import { renamesIn } from './litediff.js'

const SIGN = { add: '+', del: '−', ctx: ' ', merged: '±', moved: '↕', renamed: '≈', replaced: '→' }
const LABEL = { add: 'added', del: 'removed', merged: 'changed inside the line', moved: 'moved, not changed', renamed: 'renamed, nothing else', replaced: 'uses another name, nothing else' }
const TAG = { add: 'ins', del: 'del', was: 'del', now: 'ins' }
const TITLE = { renamed: 'Renamed', replaced: 'Replaced' }
const NOTHING = 'reordered, nothing else changed'
const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** A rename is learnt once: its old name shows on the first line, then the new one is enough. A replacement always shows both. */
const learner = () => {
  const known = new Set()
  return parts => parts.filter(p => p.t !== 'was' || p.as === 'replaced' || (!known.has(p.text) && known.add(p.text)))
}
const kindOf = r => r.t === 'mix' ? r.kind : r.t

/**
 * @param {Row[]} rows
 * @param {object} options highlight(text) returns HTML for a piece of unchanged code · open: folded imports start open
 */
export function renderHtml(rows, { highlight = escape, open = false } = {}) {
  const learn = learner()
  const name = (tag, n, title) => `<${tag} title="${escape(title)}">${escape(n.name)}</${tag}>`
  const line = r => {
    if (r.t === 'hunk') return `<div class="ld-row" data-kind="hunk"><code>${escape(r.text)}</code></div>`
    if (r.t === 'fold') {
      const names = [...r.added.map(n => name('ins', n, n.module)), ...r.removed.map(n => name('del', n, n.module)),
        ...r.changed.map(n => name('mark', n, `${n.was.name} (${n.was.module}) → ${n.name} (${n.module})`))]
      return `<details class="ld-fold"${open ? ' open' : ''}><summary><b>Imports</b> ${names.join(' ') || NOTHING}</summary>${r.rows.map(line).join('')}</details>`
    }
    const kind = kindOf(r)
    const code = r.t === 'mix' ? learn(r.parts).map(p => TAG[p.t] ? `<${TAG[p.t]} data-t="${p.as || p.t}">${escape(p.text)}</${TAG[p.t]}>` : highlight(p.text)).join('') : highlight(r.text)
    return `<div class="ld-row" data-kind="${kind}"><span>${r.old ?? ''}</span><span>${r.new ?? ''}</span><b${LABEL[kind] ? ` title="${LABEL[kind]}"` : ''}>${SIGN[kind]}</b><code>${code || ' '}</code></div>`
  }
  const names = as => {
    const all = renamesIn(flat(rows)).filter(n => n.as === as)
    return all.length ? `<div class="ld-names"><b>${TITLE[as]}</b> ${all.map(n => `<span><del data-t="${as}">${escape(n.was)}</del> → <ins data-t="${as}">${escape(n.now)}</ins> × ${n.count}</span>`).join(' ')}</div>` : ''
  }
  return `<div class="ld"><div class="ld-in">${names('renamed')}${names('replaced')}${rows.map(line).join('')}</div></div>`
}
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
