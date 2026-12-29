/** The pages behind the pictures of the README. Built from the examples, so a picture never shows something LiteDiff does not do. */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { examples } from '../examples/index.js'
import { renderHtml } from '../examples/html.js'
import { renderText } from '../bin/terminal.js'

const css = readFileSync(new URL('../examples/html.css', import.meta.url), 'utf8')
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const WORDS = /^(import|from|const|return|as|use|export|function|for|foreach|if|not|in|def|final|class|public|int|array|func|error|nil|null|namespace|package|let|mut|pub|fn|use|struct)$/

/** A few colours for the pictures. On your page, plug in Shiki, Prism or highlight.js. */
export const highlight = text => (text.match(/"[^"]*"?|`[^`]*`?|\$?[\p{L}_][\p{L}\p{N}_]*|[^\p{L}_$"`]+|./gu) || [])
  .map(t => /^["`]/.test(t) ? `<i class="s">${escape(t)}</i>` : WORDS.test(t) ? `<i class="k">${t}</i>` : escape(t)).join('')

const STYLE = `@font-face{font-family:Mono;src:url(FONT);font-weight:100 800}
body{margin:0;background:var(--page);color:var(--ink);font:14px/1.5 Mono,monospace;--page:#fff;--ink:#1f2328;--sub:#636c76;--k:#b3325b;--s:#0a5a86;--red:#fbc4c2;--green:#a9e5b8}
[data-theme=dark] body{--page:#0d1117;--ink:#e4e8ee;--sub:#8c94a1;--k:#f08ba9;--s:#9ccbf0;--red:#6a2c33;--green:#24583a}
.shot{display:grid;gap:18px;padding:4px;width:VIEWpx;box-sizing:border-box}.shot h2{font:600 13px Mono;margin:0 0 6px;color:var(--sub)}
.ld{font-family:Mono,monospace;font-variant-ligatures:none}i{font-style:normal}.k{color:var(--k)}.s{color:var(--s)}
.term{margin:0;padding:18px 20px;width:940px;box-sizing:border-box;background:#16181d;color:#dce0e7;font:13px/21px Mono;font-variant-ligatures:none}.faint{color:#8c94a1}.strike{text-decoration:line-through}.red{color:#ff9a94}.green{color:#7ddc97}.blue{color:#9cc2ff}.cyan{color:#7fd0dc}.on-red{background:#6a2c33;color:#ffd9d6;text-decoration:line-through}.on-green{background:#24583a;color:#d8f7e0}
.word{font-weight:750;letter-spacing:-.05em;line-height:1.1;font-variant-ligatures:none;white-space:nowrap}.word del{background:var(--red);text-decoration-thickness:.07em;border-radius:.12em;padding:0 .09em;font-weight:500}.word ins{background:var(--green);text-decoration:none;border-radius:.12em;padding:0 .09em;margin:0 .06em 0 .12em}
.banner{width:1000px;box-sizing:border-box;padding:40px 4px 34px;text-align:center}.banner .word{font-size:84px}.banner p{margin:22px 0 0;font-size:22px;color:var(--sub)}
.social{width:1280px;height:640px;box-sizing:border-box;padding:64px 80px;display:flex;flex-direction:column;justify-content:space-between}.social .word{font-size:104px}.social p{margin:18px 0 0;font-size:30px;color:var(--sub)}.social .ld{font-size:19px;line-height:33px}`
const page = (theme, body, width) => `<!DOCTYPE html><html data-theme="${theme}"><meta charset="utf-8"><style>${css}${STYLE.replace('VIEW', width)}</style><body>${body}</body></html>`

const WORD = '<div class="word"><del>Heavy</del><ins>Lite</ins>Diff</div>'
const MOTTO = 'The best possible diff for a human brain.'
const plain = rows => renderHtml(rows, { highlight })
const shot = e => `<div class="shot"><div><h2>git diff</h2>${plain(e.file.rows)}</div><div><h2>LiteDiff</h2>${renderHtml(e.rows, { highlight })}</div></div>`

/** The text of the command line, with its colours. */
const COLOUR = { 2: 'faint', 9: 'strike', 31: 'red', 32: 'green', 34: 'blue', 36: 'cyan', 41: 'on-red', 42: 'on-green' }
const terminal = text => `<pre class="term">${escape(text).replace(/\x1b\[([\d;]+)m([^\x1b]*)\x1b\[0m/g, (_, codes, s) => `<span class="${codes.split(';').map(c => COLOUR[c] || '').join(' ')}">${s}</span>`)}</pre>`
const named = name => examples.find(e => e.name === name)

export const pages = ['light', 'dark'].flatMap(theme => [
  { file: `banner-${theme}.png`, selector: '.banner', html: page(theme, `<div class="banner">${WORD}<p>${MOTTO}</p></div>`, 1000) },
  ...examples.map(e => ({ file: `${e.name}-${theme}.png`, selector: '.shot', html: page(theme, shot(e), 940) })),
  { file: `indent-displays-${theme}.png`, selector: '.shot', html: page(theme, `<div class="shot">${['folded', 'edges', 'lines'].map(indent => `<div><h2>${indent}</h2>${renderHtml(named('indented').rows, { highlight, indent })}</div>`).join('')}</div>`, 940) },
])
pages.push({ file: 'terminal.png', selector: '.term', html: page('dark', terminal('$ git diff\n\n' + renderText(named('renames').rows, { color: true }) + '\n\n' + renderText(named('indented').rows, { color: true })), 940) })
const hero = examples.find(e => e.name === 'renames').rows
pages.push({ file: 'social.png', selector: '.social', scale: 1, html: page('dark', `<div class="social"><div>${WORD}<p>${MOTTO}</p></div>${plain(hero.slice(1, 8))}</div>`, 1280) })

/** What the pictures were made from: the tests compare it with today's pages. */
export const fingerprint = html => createHash('sha256').update(html).digest('hex').slice(0, 16)
