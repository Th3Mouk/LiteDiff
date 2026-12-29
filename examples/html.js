/** One way to draw LiteDiff's rows, used for the pictures of the README. Not part of the package: copy it, or draw your own. */
import { renamesIn } from '../src/litediff.js'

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
