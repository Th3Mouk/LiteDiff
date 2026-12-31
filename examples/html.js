/** One way to draw LiteDiff's rows, used for the pictures of the README. Not part of the package: copy it, or draw your own. */
import { renamesIn } from '../src/litediff.js'

const SIGN = { add: '+', del: '−', ctx: ' ', merged: '±', moved: '↕', renamed: '≈', replaced: '→', indented: '', wrapped: '' }
const LABEL = { add: 'added', del: 'removed', merged: 'changed inside the line', moved: 'moved, not changed', renamed: 'renamed, nothing else', replaced: 'uses another name, nothing else', indented: 'indentation, nothing else', wrapped: 'line breaks, nothing else' }
const TAG = { add: 'ins', del: 'del', was: 'del', now: 'ins' }
const TITLE = { renamed: 'Renamed', replaced: 'Replaced' }
const NOTHING = 'reordered, nothing else changed'
const escape = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
/** A rename is told once: its old name shows on the first line, then the new one is enough. A replacement always shows both. */
const drawn = parts => parts.filter(p => p.t !== 'was' || p.first || p.as === 'replaced')
/** `»` or `«` where the spaces of an indented line came or went. */
const chevrons = parts => parts.map((p, i) => p.as !== 'indent' ? (parts[i + 1]?.as === 'indent' && parts[i + 1].t === 'del' ? outdented(p) : p)
  : { t: 'same', text: '', after: p.t === 'add' ? '»' + p.text.replace(/^ /, '') : '' })
const outdented = p => p.text.endsWith('\t') ? { ...p, text: p.text.slice(0, -1), after: '«\t' } : p.text.endsWith('  ') ? { ...p, text: p.text.slice(0, -2), after: '« ' } : p
const kindOf = r => r.t === 'mix' ? r.kind : r.t

/**
 * @param {Row[]} rows
 * @param {object} options highlight(text) returns HTML for a piece of unchanged code · open: folds start open · indent: how a shifted
 *                         block shows: `folded`, `edges` (its first and last lines stay in sight) or `lines`
 */
export function renderHtml(rows, { highlight = escape, open = false, indent = 'folded' } = {}) {
  const name = (tag, n, title) => `<${tag} title="${escape(title)}">${escape(n.name)}</${tag}>`
  const line = r => {
    if (r.t === 'hunk') return `<div class="ld-row" data-kind="hunk"><code>${escape(r.text)}</code></div>`
    if (r.kind === 'indent') {
      const cut = indent === 'edges' && r.rows.length > 4 ? 1 : 0, inner = cut ? r.rows.slice(1, -1) : r.rows
      if (indent === 'lines' || (indent === 'edges' && !cut)) return r.rows.map(line).join('')
      const fold = `<details class="ld-fold ld-shift"${open ? ' open' : ''}><summary>${r.by > 0 ? '»' : '«'} ${inner.length} lines ${r.by > 0 ? 'indented' : 'outdented'}, nothing else changed</summary>${inner.map(line).join('')}</details>`
      return cut ? line(r.rows[0]) + fold + line(r.rows.at(-1)) : fold
    }
    if (r.t === 'fold') {
      const names = [...r.added.map(n => name('ins', n, n.module)), ...r.removed.map(n => name('del', n, n.module)),
        ...r.changed.map(n => name('mark', n, `${n.was.name} (${n.was.module}) → ${n.name} (${n.module})`))]
      return `<details class="ld-fold"${open ? ' open' : ''}><summary><b>Imports</b> ${names.join(' ') || NOTHING}</summary>${r.rows.map(line).join('')}</details>`
    }
    const kind = kindOf(r)
    const code = kind === 'indented' ? chevrons(r.parts).map(p => highlight(p.text) + (p.after ? `<u>${p.after}</u>` : '')).join('') : r.t === 'mix' ? drawn(r.parts).map(p => TAG[p.t] ? `<${TAG[p.t]} data-t="${p.as || p.t}">${escape(p.text)}</${TAG[p.t]}>` : highlight(p.text)).join('') : highlight(r.text)
    return `<div class="ld-row" data-kind="${kind}"><span>${r.old ?? ''}</span><span>${r.new ?? ''}</span><b${LABEL[kind] ? ` title="${LABEL[kind]}"` : ''}>${SIGN[kind]}</b><code>${code || ' '}</code></div>`
  }
  const names = as => {
    const all = renamesIn(rows).filter(n => n.as === as)
    return all.length ? `<div class="ld-names"><b>${TITLE[as]}</b> ${all.map(n => `<span><del data-t="${as}">${escape(n.was)}</del> → <ins data-t="${as}">${escape(n.now)}</ins> × ${n.count}</span>`).join(' ')}</div>` : ''
  }
  return `<div class="ld"><div class="ld-in">${names('renamed')}${names('replaced')}${rows.map(line).join('')}</div></div>`
}
