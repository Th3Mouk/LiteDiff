/**
 * LiteDiff: the best possible diff for a human brain. A diff in, a lighter one out, nothing lost.
 * One file, no dependency, no interface: it returns rows, you draw them with what you like.
 */

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/

// ── reading a diff ──────────────────────────────────────────────────────────────────────────────

/** The rows of one file's patch, as `git diff` or the GitHub API writes it. */
export function parsePatch(patch) {
  const file = { rows: [] }
  readHunks(String(patch || '').split('\n'), 0, file)
  return file.rows
}

/** Every file of a `git diff`, with its rows. */
export function parseDiff(diff) {
  const lines = String(diff || '').split('\n'), files = []
  let file = null
  for (let i = 0; i < lines.length;) {
    const line = lines[i].replace(/\r$/, '')
    if (line.startsWith('diff --git ')) {
      const m = /^diff --git "?a\/(.*?)"? "?b\/(.*?)"?$/.exec(line)
      files.push(file = { path: m ? m[2] : '', oldPath: m ? m[1] : '', notes: [], rows: [] })
    } else if (HUNK.test(line)) {
      if (!file) files.push(file = { path: '', oldPath: '', notes: [], rows: [] })
      i = readHunks(lines, i, file)
      continue
    } else if (/^--- /.test(line) && /^\+\+\+ /.test(lines[i + 1] || '')) {
      if (!file || file.rows.length) files.push(file = { path: '', oldPath: '', notes: [], rows: [] })
      const name = s => s.slice(4).replace(/\t.*$/, '').replace(/\r$/, '').replace(/^"(.*)"$/, '$1').replace(/^[ab]\//, '')
      const before = name(line), after = name(lines[i + 1])
      file.oldPath = before === '/dev/null' ? after : before
      file.path = after === '/dev/null' ? before : after
      i++
    } else if (file && /^(new file|deleted file|rename |similarity|Binary files|old mode|new mode)/.test(line)) file.notes.push(line)
    i++
  }
  return files
}

/** Reads hunks from line `i` on. The counts of the header say where a hunk ends, so `--- x` inside one stays a removed line. */
function readHunks(lines, i, file) {
  for (; i < lines.length; i++) {
    const m = HUNK.exec(lines[i].replace(/\r$/, ''))
    if (!m) return i
    let old = +m[1], now = +m[3], oldLeft = m[2] == null ? 1 : +m[2], nowLeft = m[4] == null ? 1 : +m[4]
    file.rows.push({ t: 'hunk', text: m[0] })
    while (i + 1 < lines.length && (oldLeft > 0 || nowLeft > 0 || lines[i + 1][0] === '\\')) {
      const raw = lines[++i].replace(/\r$/, ''), text = raw.slice(1)
      if (raw[0] === '\\') continue   // "\ No newline at end of file"
      if (raw[0] === '+') { file.rows.push({ t: 'add', new: now++, text }); nowLeft-- }
      else if (raw[0] === '-') { file.rows.push({ t: 'del', old: old++, text }); oldLeft-- }
      else if (raw[0] === ' ' || raw === '') { file.rows.push({ t: 'ctx', old: old++, new: now++, text }); oldLeft--; nowLeft-- }
      else return i   // a cut patch
    }
  }
  return i
}

// ── import statements, language by language ─────────────────────────────────────────────────────
// `read` gets one statement on one line and answers null when it is not plainly an import: the rows then stay as they are.
//   key     two statements with the same key are the same import, before and after
//   list    what stands between the braces, or null
//   names   what the statement brings into the file: { local, name, module }
//   effect  importing it is the point (`import "./reset.css"`): its order runs code, so it is never folded nor dimmed

const split = s => s.split(',').map(x => x.trim()).filter(Boolean)
const localOf = item => item.replace(/^type /, '').split(' as ').pop()
const around = (one, open, close) => {
  const a = one.indexOf(open), b = one.lastIndexOf(close), pad = one[a + 1] === ' ' ? ' ' : ''
  return { head: one.slice(0, a + 1) + pad, tail: pad + one.slice(b) }
}

const LANGUAGES = [
  {
    files: /\.([cm]?[jt]sx?|vue|svelte|astro)$/i,
    start: /^\s*import\b(?!\s*[(.])/,
    done: s => /^\s*import\s*["'][^"']*["']|\bfrom\s*["'][^"']*["']/.test(s),
    comment: /\/\/|\/\*/,
    read(one) {
      let m = /^import ?(["'])(.+?)\1;?$/.exec(one)
      if (m) return { key: `effect ${m[2]}`, list: null, names: [{ local: m[2], name: m[2], module: m[2] }], effect: true }
      m = /^import (type )?(.+?) ?from ?(["'])(.+?)\3;?$/.exec(one)
      if (!m) return null
      const [, type = '', what, , module] = m, braces = /^([^{}]*?)\{([^{}]*)\}$/.exec(what)
      if (!braces && !/^[\w$*, ]+$/.test(what)) return null
      const list = braces ? split(braces[2]) : null, rest = split(braces ? braces[1] : what)
      return {
        key: `${type}${rest.join()}${list ? '{}' : ''} ${module}`, list, ...(list ? around(one, '{', '}') : {}),
        names: [...rest, ...(list || [])].map(x => ({ local: localOf(x), name: (type + x).replace(/^type type /, 'type '), module })),
      }
    },
  },
  {
    files: /\.(php|phtml|inc)$/i,
    start: /^use [\\\w]/,
    done: s => /;\s*$/.test(s),
    comment: /\/\/|\/\*|#/,
    read(one) {
      const m = /^use ((?:function |const )?)\\?([\\\w]+?)(?:\\\{([^{}]*)\}|(?: as (\w+))?);$/.exec(one)
      if (!m) return null
      const [, sort, path, inside] = m, short = p => p.split('\\').pop()
      if (inside == null) {
        const name = short(path) + (m[4] ? ` as ${m[4]}` : '')
        return { key: `${sort}${path} ${m[4] || ''}`, list: null, names: [{ local: sort + localOf(name), name, module: path }] }
      }
      const list = split(inside)
      return { key: `${sort}${path}{}`, list, ...around(one, '{', '}'),
        names: list.map(x => ({ local: sort + short(localOf(x)), name: short(x), module: `${path}\\${x.split(' as ')[0]}` })) }
    },
  },
  {
    files: /\.pyi?$/i,
    start: /^(from [.\w]+ import\b|import [.\w])/,
    done: s => !s.includes('(') || s.includes(')'),
    comment: /#|\\$/m,
    read(one) {
      let m = /^import ([\w.]+(?: as \w+)?)$/.exec(one)
      if (m) return { key: one, list: null, names: [{ local: localOf(m[1]), name: m[1], module: m[1].split(' as ')[0] }] }
      m = /^from ([.\w]+) import (?:\(([^()]*)\)|([\w, *]+))$/.exec(one)
      if (!m) return null
      const list = split(m[2] ?? m[3]), module = m[1]
      return { key: `from ${module}`, list, head: `from ${module} import `, tail: '', names: list.map(x => ({ local: localOf(x), name: x, module })) }
    },
  },
  {
    files: /\.go$/i,
    block: { open: /^import \($/, close: /^\)/ },
    start: /^(\t|import )([\w.]+ )?"[^"]+"$/,
    done: () => true,
    comment: /\/\/|\/\*/,
    read(one) {
      const m = /^(?:import )?(?:([\w.]+) )?"([^"]+)"$/.exec(one)
      return m && { key: `${m[1] || ''} ${m[2]}`, list: null, effect: m[1] === '_', names: [{ local: m[2], name: m[1] ? `${m[1]} ${m[2]}` : m[2], module: m[2] }] }
    },
  },
  {
    files: /\.rs$/i,
    start: /^\s*(?:pub(?:\([^)]*\))? )?use [\w:{*]/,
    done: s => /;\s*$/.test(s),
    comment: /\/\/|\/\*/,
    attribute: /^\s*#!?\[/,   // `#[cfg(test)]` above an import decides when it exists
    read(one) {
      const m = /^((?:pub(?:\([^)]*\))? )?use )([^;]+);$/.exec(one)
      if (!m) return null
      const [, start, tree] = m, names = rustNames(tree)
      if (!names) return null
      const group = /^((?:[\w#]+::)*)\{(.*)\}$/.exec(tree)
      return { key: start + (group ? `${group[1]}{}` : tree), list: group ? splitOutside(group[2]) : null, ...(group ? around(one, '{', '}') : {}),
        names: names.map(n => ({ ...n, local: start + n.local })) }
    },
  },
]
/** Splits on the commas that are not inside inner braces. */
function splitOutside(s) {
  const out = ['']
  let depth = 0
  for (const c of s) {
    if (c === '{') depth++
    if (c === '}') depth--
    if (c === ',' && !depth) out.push('')
    else out[out.length - 1] += c
  }
  return out.map(x => x.trim()).filter(Boolean)
}
/** What a Rust `use` tree brings in, inner groups included; null when it is not one. */
function rustNames(tree, prefix = '') {
  const group = /^((?:::)?(?:[\w#]+::)*)\{(.*)\}$/.exec(tree)
  if (group) {
    const all = splitOutside(group[2]).map(x => rustNames(x, prefix + group[1]))
    return all.includes(null) ? null : all.flat()
  }
  const m = /^((?:::)?(?:[\w#]+::)*)([\w#]+|\*)(?: as (\w+))?$/.exec(tree)
  if (!m) return null
  const own = m[2] === 'self' && prefix, module = own ? prefix.replace(/::$/, '') : prefix + m[1] + m[2]
  const name = m[2] === '*' ? module : own ? module.split('::').pop() : m[2]
  return [{ local: m[3] && m[3] !== '_' ? m[3] : m[3] === '_' ? module : name, name: m[3] ? `${name} as ${m[3]}` : name, module }]
}
const languageOf = path => LANGUAGES.find(l => l.files.test(path || '')) || null

/** The import statements among `ids` (the rows of one side of a hunk), each with the rows it stands on. */
function statements(lang, rows, ids, inBlock) {
  const out = []
  for (let k = 0; k < ids.length; k++) {
    const text = rows[ids[k]].text
    if (lang.block) {
      if (lang.block.open.test(text)) { inBlock = true; continue }
      if (lang.block.close.test(text)) inBlock = false
      if (!inBlock && !text.startsWith('import ')) continue
    }
    if (!lang.start.test(text)) continue
    let end = k, all = text
    while (!lang.done(all) && end + 1 < ids.length && end - k < 80) all += '\n' + rows[ids[++end]].text
    if (!lang.done(all) || lang.comment.test(all.replace(/(["'])[^"'\n]*\1/g, ''))) continue
    const one = all.replace(/\s+/g, ' ').replace(/, ?([})])/, (_, c) => (c === '}' && /\{ /.test(all.replace(/\s+/g, ' ')) ? ' ' : '') + c).trim()
    const read = lang.read(one)
    if (!read) continue
    // the same import deeper in the file, or under a condition, is not the same import
    const above = rows[ids[k - 1]]?.text, place = /^\s*/.exec(text)[0] + (above && lang.attribute?.test(above) ? above.trim() : '')
    out.push({ ...read, key: place + read.key, names: read.names.map(n => ({ ...n, scope: place })), one: /^\s*/.exec(text)[0] + one, ids: ids.slice(k, end + 1) })
    k = end
  }
  return out
}

// ── the rules ───────────────────────────────────────────────────────────────────────────────────

/** The new list, with each removed item where it stood. */
function mergeLists(before, after) {
  const out = after.map(x => [x, before.includes(x) ? 'same' : 'add'])
  before.forEach((x, i) => {
    if (after.includes(x)) return
    let at = 0
    for (let j = i - 1; j >= 0 && !at; j--) at = out.findIndex(y => y[0] === before[j]) + 1
    out.splice(at, 0, [x, 'del'])
  })
  return out
}

function mergeImports(rows, before, after, maxWidth, put) {
  const only = (all, key) => all.filter(x => x.key === key).length === 1
  for (const b of after) {
    const a = before.find(x => x.key === b.key)
    if (!a || b.effect || !only(before, b.key) || !only(after, b.key)) continue
    const ids = [...new Set([...a.ids, ...b.ids])], has = t => ids.some(i => rows[i].t === t)
    if (!has('del') || !has('add')) continue   // one item on its own line, only added or only removed: already as short as it gets
    const moved = !b.list || (a.list.length === b.list.length && a.list.every(x => b.list.includes(x)))
    const parts = moved ? [{ t: 'same', text: b.one }] : [{ t: 'same', text: b.head }]
    if (!moved) {
      // a comma belongs to the side that has a name after it, so that each side reads exactly as it was written
      const list = mergeLists(a.list, b.list), more = (i, gone) => list.slice(i + 1).some(x => x[1] !== gone)
      list.forEach(([text, t], i) => {
        append(parts, t, text)
        const was = t !== 'add' && more(i, 'add'), now = t !== 'del' && more(i, 'del')
        if (was || now) append(parts, was && now ? 'same' : was ? 'del' : 'add', ', ')
      })
      append(parts, 'same', b.tail)
    }
    if (parts.reduce((n, p) => n + p.text.length, 0) > maxWidth) continue
    put(b.ids[0], ids, { kind: moved ? 'moved' : 'merged', parts, old: rows[a.ids[0]].old, new: rows[b.ids[0]].new })
  }
}

/** Adds text to a list of parts, in the last one when it is of the same kind. */
function append(parts, t, text) {
  if (parts.at(-1)?.t === t) parts.at(-1).text += text
  else if (text) parts.push({ t, text })
}

const TOKEN = /[\p{L}_$][\p{L}\p{N}_$]*|\d[\w.]*|\s+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|./gu
const NAME = /^[\p{L}_$][\p{L}\p{N}_$]*$/u
const tokens = s => s.match(TOKEN) || []
const namesIn = text => new Set((text.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) || []))

/** Each run of removed lines followed by added ones. */
function blocks(rows, used) {
  const out = []
  for (let i = 0; i < rows.length;) {
    if (rows[i].t !== 'del') { i++; continue }
    const del = [], add = []
    while (rows[i]?.t === 'del') del.push(i++)
    while (rows[i]?.t === 'add') add.push(i++)
    const free = i => !used.has(i)
    if (add.length) out.push({ del: del.filter(free), add: add.filter(free), pairs: del.length === add.length ? del.map((d, k) => [d, add[k]]).filter(p => p.every(free)) : [] })
  }
  return out
}

// ── lines that only moved sideways ──────────────────────────────────────────────────────────────

/** Languages where the indentation says nothing to the computer. Python, YAML and everything not named here keep their lines. */
const FREE_INDENT = /\.([cm]?[jt]sx?|vue|svelte|astro|php|phtml|go|rs|java|kts?|cs|c|h|cc|cpp|hpp|swift|dart|rb|lua|css|scss|less|jsonc?|html?|xml|twig|sql|tf|graphql|gql)$/i
/** One end of a text over several lines: what is inside it may count its spaces. */
const opensText = s => /<<[<~-]?["']?\w|"""|'''/.test(s) || (s.replace(/\\./g, '').match(/`/g) || []).length % 2 > 0 || (s.replace(/\\./g, '').match(/"/g) || []).length % 2 > 0
const leadOf = s => /^\s*/.exec(s)[0]
/** What the second line has more in front (`+    `), or less (`-    `), when nothing else differs; else null. */
function stepOf(before, after) {
  const a = leadOf(before), b = leadOf(after)
  if (a === b || before.slice(a.length) !== after.slice(b.length)) return null
  return b.startsWith(a) ? `+${b.slice(a.length)}` : a.startsWith(b) ? `-${a.slice(b.length)}` : null
}

/** The removed and added lines of a hunk that are the same ones a step aside: [[removed, added]…], in order. */
function shiftedPairs(rows, lo, hi, skip) {
  const ids = range(lo, hi), del = ids.filter(i => rows[i].t === 'del'), add = ids.filter(i => rows[i].t === 'add')
  if (del.length < MIN_SHIFTED || add.length < MIN_SHIFTED || del.length * add.length > 4e6) return []
  const known = new Map(), steps = new Map(), blank = i => !rows[i].text.trim()
  for (const d of del) if (!blank(d)) known.set(rows[d].text.trimStart(), [...(known.get(rows[d].text.trimStart()) || []), d])
  for (const a of add) for (const d of known.get(rows[a].text.trimStart()) || []) {
    const step = stepOf(rows[d].text, rows[a].text)
    if (step) steps.set(step, (steps.get(step) || 0) + 1)
  }
  const [step, n] = [...steps].sort((a, b) => b[1] - a[1])[0] || []
  if (!(n >= MIN_SHIFTED) || ids.some(i => opensText(rows[i].text))) return []
  // a line that went past a statement that stayed did not only move sideways; past a bracket, it did
  const words = [0]
  for (let i = lo; i < hi; i++) words.push(words.at(-1) + (rows[i].t === 'ctx' && /[\p{L}\p{N}]/u.test(rows[i].text) ? 1 : 0))
  const worth = (d, a) => words[Math.max(d, a) - lo] !== words[Math.min(d, a) - lo] || skip(rows[d].text) ? 0
    : blank(d) ? +(rows[d].text === rows[a].text) : 2 * (stepOf(rows[d].text, rows[a].text) === step)
  const best = Array.from({ length: del.length + 1 }, () => new Uint32Array(add.length + 1))
  for (let x = del.length - 1; x >= 0; x--) for (let y = add.length - 1; y >= 0; y--) {
    const w = worth(del[x], add[y])
    best[x][y] = Math.max(w && best[x + 1][y + 1] + w, best[x + 1][y], best[x][y + 1])
  }
  const pairs = []
  for (let x = 0, y = 0; x < del.length && y < add.length;) {
    const w = worth(del[x], add[y])
    if (w && best[x][y] === best[x + 1][y + 1] + w) pairs.push([del[x++], add[y++]])
    else if (best[x + 1][y] >= best[x][y + 1]) x++
    else y++
  }
  return pairs
}
const MIN_SHIFTED = 3

/** Both lines of each pair side by side, the removed one first even when git wrote it after; the others around them in the order of their own side. */
function sideBySide(rows, lo, hi, pairs) {
  const place = new Map(pairs.flatMap(([d, a], k) => [[d, k + .4], [a, k + .5]]))
  for (const side of [0, 1]) {
    let k = 0
    for (let i = lo; i < hi; i++) {
      if (k < pairs.length && pairs[k][side] === i) k++
      else if (side ? rows[i].t !== 'del' : rows[i].t === 'del') place.set(i, k)
    }
  }
  return range(lo, hi).sort((a, b) => place.get(a) - place.get(b) || a - b)
}

/** The rows with every shifted block gathered, and where these blocks are: { rows, runs: [[from, to, step]…] }. */
function gatherShifted(rows, skip) {
  const out = [], runs = []
  for (let lo = 0; lo < rows.length;) {
    let hi = lo + 1
    while (hi < rows.length && rows[hi].t !== 'hunk') hi++
    const start = rows[lo].t === 'hunk' ? lo + 1 : lo
    let pairs = shiftedPairs(rows, start, hi, skip), order, found
    for (let known = -1; pairs.length && known !== pairs.length;) {   // a run too short to be worth it goes back to two lines each
      known = pairs.length
      order = sideBySide(rows, start, hi, pairs)
      found = []
      const partner = new Map(pairs), blank = i => !rows[i].text.trim()
      for (let k = 0; k < order.length;) {
        if (!partner.has(order[k]) || blank(order[k])) { k++; continue }
        let end = k, last = k, lines = 0
        while (end < order.length && (partner.has(order[end]) || (rows[order[end]].t === 'ctx' && blank(order[end])))) {
          const two = partner.has(order[end]) ? 2 : 1
          if (!blank(order[end])) { lines++; last = end + two }
          end += two
        }
        if (lines >= MIN_SHIFTED) found.push([k, last])
        k = end
      }
      const inside = new Set(found.flatMap(([a, b]) => order.slice(a, b)))
      pairs = pairs.filter(([d]) => inside.has(d))
    }
    if (start > lo) out.push(rows[lo])
    for (const [a, b] of pairs.length ? found : []) runs.push([out.length + a, out.length + b])
    out.push(...(pairs.length ? order : range(start, hi)).map(i => rows[i]))
    lo = hi
  }
  return { rows: out, runs }
}

// ── one line cut into several, several joined into one ─────────────────────────────────────────

/** Languages where a line break between brackets says nothing to the computer. */
const FREE_BREAKS = path => FREE_INDENT.test(path) || /\.pyi?$/i.test(path)
const STRINGS = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g
const CLOSER = /^(?:\/?>|[)\]}])/
/** A line whose breaks may count: a comment, a text over several lines, what a `return` alone would cut, an operator that would start a statement. */
const breaksCount = s => {
  const code = s.replace(STRINGS, '0')
  return /["'`]|(^|[^:])\/\/|\/\*|<!--|(^|\s)(#|--)|^\s*[*+-]|<<<|\b(return|throw|yield|break|continue)\s*$/.test(code)
    || /[>}][^<>={}()]*[^<>={}()\s][^<>={}()]*<\/|(?<!=)[>}]\s+[<{].*<\//.test(code)   // the text of a page: its spaces show
}
/** In Python and Rust, `(a,)` is not `(a)`: may the comma that ends line `i` be left out? */
function looseComma(lines, i, path) {
  if (!/\.(pyi?|rs)$/i.test(path)) return true
  const lead = k => leadOf(lines[k]).length
  let open = i - 1
  while (open > 0 && lead(open) >= lead(i)) open--
  if (/\w\($/.test(lines[open]) && !/\b(return|yield|in|if|and|or|not|else|is|assert|del|await|match)\($/.test(lines[open])) return true
  for (let k = open + 1; k < i; k++) if (lead(k) === lead(i) && lines[k].endsWith(',')) return true
  return false
}

/**
 * Is `lines` the line `one` with its items below each other? Every piece of `one` must be there, in order, as whole lines.
 * Answers where each line stands in `one`: [from, to, comma left out], or null for a line that `one` does not have.
 */
function layOut(one, lines, path) {
  const text = lines.map(l => l.trim()), seen = new Set()
  const go = (i, at) => {
    while (one[at] === ' ' || one[at] === '\t') at++
    if (i === lines.length) return at === one.length ? [] : null
    const key = `${i} ${at}`
    if (seen.has(key)) return null
    seen.add(key)
    const fits = t => one.startsWith(t, at) && !(/\w$/.test(t) && /\w/.test(one[at + t.length] || ''))
    const short = text[i].endsWith(',') && i > 0 && text[i].slice(0, -1)
    const end = fits(text[i]) ? at + text[i].length : short && fits(short) && CLOSER.test(one.slice(at + short.length).trimStart()) && looseComma(lines, i, path) ? at + short.length : -1
    let rest = end < 0 ? null : go(i + 1, end)
    if (rest) return [[at, end, end - at < text[i].length], ...rest]
    rest = i > 0 && i < lines.length - 1 ? go(i + 1, at) : null
    return rest && [null, ...rest]
  }
  const found = go(0, leadOf(one).length)
  return found && found.slice(1, -1).some((p, i) => p && /[\p{L}\p{N}]/u.test(text[i + 1])) ? found : null
}

/** The lines that open, hold at least one deeper line, and close at the same column: [[from, to]…]. */
function spansOf(rows, ids) {
  const lead = ids.map(i => rows[i].text.trim() ? leadOf(rows[i].text).length : -1), out = []
  for (let s = 0; s < ids.length; s++) {
    let e = s + 1
    while (lead[s] >= 0 && e < ids.length && e - s < 80 && lead[e] > lead[s]) e++
    if (e - s > 1 && lead[e] === lead[s] && CLOSER.test(rows[ids[e]].text.trim())) out.push([s, e + 1])
  }
  return out
}

/** The rows with each cut or joined line next to what it became: { rows, wraps: [{ one, lines, places }…] }. `runs` stay where they are. */
function gatherWrapped(rows, runs, path, skip) {
  const out = rows.slice(), wraps = [], shifted = new Set(runs.flatMap(([a, b]) => range(a, b)))
  for (let i = 0; i < rows.length;) {
    const start = i, del = [], add = [], next = t => i < rows.length && rows[i].t === t && !shifted.has(i)
    while (next('del')) del.push(i++)
    while (next('add')) add.push(i++)
    if (i === start) i++
    if (!del.length || !add.length || del.length + add.length < 4) continue
    const found = []
    for (const [ones, many, cut] of [[del, add, true], [add, del, false]]) for (const [s, e] of spansOf(rows, many)) {
      const lines = many.slice(s, e).map(k => rows[k].text)
      let risky = null
      for (const [k, id] of ones.entries()) {
        const one = rows[id].text
        if (!one.trimStart().startsWith(lines[0].trim()) || (!FREE_INDENT.test(path) && leadOf(one) !== leadOf(lines[0]))) continue
        risky ??= skip(lines[0]) || lines.some(breaksCount)
        const places = !risky && !breaksCount(one) && layOut(one.trimEnd(), lines, path)
        if (places) { found.push({ del: cut ? [k, k + 1] : [s, e], add: cut ? [s, e] : [k, k + 1], places, cut }); break }
      }
    }
    const order = []
    let d = 0, a = 0
    for (const f of found.sort((x, y) => x.del[0] - y.del[0] || y.places.length - x.places.length)) {
      if (f.del[0] < d || f.add[0] < a) continue
      order.push(...del.slice(d, f.del[0]), ...add.slice(a, f.add[0]))
      const at = start + order.length, n = f.del[1] - f.del[0]
      order.push(...del.slice(...f.del), ...add.slice(...f.add))
      d = f.del[1]
      a = f.add[1]
      wraps.push({ cut: f.cut, places: f.places, one: f.cut ? at : at + n, lines: f.cut ? range(at + 1, start + order.length) : range(at, at + n) })
    }
    order.push(...del.slice(d), ...add.slice(a))
    order.forEach((from, k) => { out[start + k] = rows[from] })
  }
  return { rows: out, wraps }
}

/** The joined line, with what was lost on the way where it stood. */
function joinedParts(one, texts, places) {
  const parts = []
  let at = 0, lost = [], comma = false
  const tell = closes => {
    if (!lost.length) return
    let text = lost.join(' ')
    const before = one.slice(0, at), glued = /[^\s([{]$/.test(before)
    if (closes) text = text.replace(/,$/, '')
    append(parts, 'del', comma ? `, ${text}` : glued ? ` ${text}` : closes && /[([{]$/.test(before) ? text : `${text} `)
    lost = []
  }
  places.forEach((p, i) => {
    if (!p) return lost.push(texts[i].trim())
    // the space before a piece goes with what precedes it, except when a lost item comes with its own comma
    const gap = !comma && lost.length ? p[0] : at
    append(parts, 'same', one.slice(at, gap))
    at = gap
    tell(CLOSER.test(one.slice(p[0])))
    append(parts, 'same', one.slice(at, p[1]))
    at = p[1]
    comma = p[2]
  })
  append(parts, 'same', one.slice(at))
  return parts
}

/** Does this text give `name` its meaning: a declaration, an assignment, a parameter? */
function declares(text, name) {
  const n = name.replace(/\$/g, '\\$'), word = `(?<![\\w$])${n}(?![\\w$])`
  return new RegExp([
    `\\b(?:const|let|var|function|class|interface|type|enum|trait|struct|def|func|fn|mod|case)\\s+(?:mut\\s+)?[&*]?${word}`,
    `^\\s*(?:(?:const|let|var|export|public|private|protected|static|readonly|final)\\s+)*(?:[\\w?|\\\\]+\\s+)?${word}\\s*(?::[^=]+?)?\\s:?=\\s`,
    `\\b(?:function|def|func|fn)\\b[^(]*\\(.*${word}`,
    `[(,]\\s*${word}[^()]*\\)\\s*(?::[^=]+)?=>|${word}\\s*=>`,
    `^\\s*(?:(?:async|static|public|private|protected|get|set)\\s+)*${word}\\([^;]*\\)\\s*(?::[^{]+)?\\{\\s*$`,
  ].join('|'), 'm').test(text)
}

/**
 * Names that became another one everywhere: at least twice, the old one gone, the new one not there before.
 * `renamed` when both declarations are in sight and neither name is imported. Everything else is `replaced`: the code may
 * now use another thing, and a reader must know it.
 */
function findRenames(rows, used, texts, imported) {
  const to = new Map(), count = new Map(), refused = new Set()
  for (const [d, a] of blocks(rows, used).flatMap(b => b.pairs)) {
    const x = tokens(rows[d].text), y = tokens(rows[a].text)
    if (x.length !== y.length) continue
    const at = x.flatMap((t, k) => t === y[k] ? [] : [k])
    if (!at.length || !at.every(k => NAME.test(x[k]) && NAME.test(y[k]))) continue
    for (const k of at) {
      if (to.has(x[k]) && to.get(x[k]) !== y[k]) refused.add(x[k])
      to.set(x[k], y[k])
      count.set(x[k], (count.get(x[k]) || 0) + 1)
    }
  }
  const side = without => rows.filter(r => r.t !== 'hunk' && r.t !== without).map(r => r.text).join('\n')
  const before = namesIn(texts.oldText ?? side('add')), after = namesIn(texts.newText ?? side('del')), targets = [...to.values()]
  const gone = texts.oldText ?? side('add'), come = texts.newText ?? side('del')
  return new Map([...to]
    .filter(([was, now]) => !refused.has(was) && count.get(was) > 1 && !after.has(was) && !before.has(now) && targets.filter(t => t === now).length === 1)
    .map(([was, now]) => [was, { now, as: !imported.has(was) && !imported.has(now) && declares(gone, was) && declares(come, now) ? 'renamed' : 'replaced' }]))
}

/** Two lines as one: the same line under its new names, or one that also gained, or lost, a single piece. */
function mergeLines(rows, used, renames, on, put) {
  const renamed = x => x.map(t => renames.get(t)?.now ?? t)
  const kept = (parts, x) => x.forEach(t => { const to = renames.get(t); if (to) parts.push({ t: 'was', text: t, as: to.as }, { t: 'now', text: to.now, as: to.as }); else append(parts, 'same', t) })
  const row = (d, a, kind, parts) => put(a, [d, a], { kind, parts, old: rows[d].old, new: rows[a].new })
  for (const block of blocks(rows, used)) {
    let from = 0
    for (const d of renames.size ? block.del : []) {
      const x = tokens(rows[d].text), text = renamed(x).join('')
      if (text === rows[d].text) continue
      const k = block.add.findIndex((a, k) => k >= from && rows[a].text === text)
      if (k < 0) continue
      const parts = []
      kept(parts, x)
      row(d, block.add[k], parts.some(p => p.as === 'replaced') ? 'replaced' : 'renamed', parts)
      from = k + 1
    }
    for (const [d, a] of on.mergeLines ? block.pairs : []) {
      const x = tokens(rows[d].text), x2 = renamed(x), y = tokens(rows[a].text), gained = y.length > x.length
      const [short, long] = gained ? [x2, y] : [y, x2]
      if (short.length === long.length || rows[gained ? a : d].text.length > on.maxWidth) continue
      let head = 0, tail = 0
      while (head < short.length && short[head] === long[head]) head++
      while (tail < short.length - head && short.at(-1 - tail) === long.at(-1 - tail)) tail++
      const cut = long.length - tail, piece = (gained ? y : x).slice(head, cut).join('')
      // an indentation, or a line that kept only its brackets, is not "the same line with one piece more";
      // and a lone `!` or `=` is too small to be shown inside a line: `>` that becomes `>=` keeps its two lines
      if (head + tail !== short.length || !/[\p{L}\p{N}]/u.test(piece) || !long.slice(0, head).join('').trim() || namesIn(short.join('')).size < 2) continue
      const parts = []
      kept(parts, x.slice(0, head))
      append(parts, gained ? 'add' : 'del', piece)
      kept(parts, x.slice(x.length - tail))
      row(d, a, 'merged', parts)
    }
  }
}

// ── for the one who draws ───────────────────────────────────────────────────────────────────────

/** The new names of condensed rows, each once: [{ was, now, as, count }], `as` being 'renamed' or 'replaced'. */
export function renamesIn(rows) {
  const out = new Map()
  for (const { parts = [] } of rows.flatMap(r => r.rows || [r])) parts.forEach((p, i) => {
    if (p.t !== 'was') return
    const seen = out.get(p.text) || { was: p.text, now: parts[i + 1].text, as: p.as, count: 0 }
    seen.count++
    out.set(p.text, seen)
  })
  return [...out.values()]
}

const GONE = new Set(['del', 'was']), COME = new Set(['add', 'now'])

/** A row as one line of code, `side` being 'new' or 'old'. Names of an import that only changed order are in their new order on both sides. */
export function textOf(row, side = 'new') {
  const hidden = side === 'old' ? COME : GONE
  return row.parts ? row.parts.filter(p => !hidden.has(p.t)).map(p => p.text).join('') : row.text
}

/**
 * The parts of a merged row with the syntax colours of your highlighter: each part gets `tokens`, cut where it starts and
 * ends. Give the tokens of `textOf(row)`, and of `textOf(row, 'old')` to colour what is gone too. A token is any object
 * with its text in `content`, as Shiki writes them; everything else in it is kept.
 */
export function withTokens(row, tokens, oldTokens) {
  const line = side => side && { side, at: 0, text: side.map(t => t.content).join('') }
  const now = line(tokens), old = line(oldTokens), usable = (l, side) => l && l.text === textOf(row, side)
  const read = { now: usable(now, 'new') && now, old: usable(old, 'old') && old }
  return row.parts.map(p => {
    const from = read[GONE.has(p.t) ? 'old' : 'now']
    const cut = from ? slice(from.side, from.at, from.at + p.text.length) : [{ content: p.text }]
    if (read.now && !GONE.has(p.t)) read.now.at += p.text.length
    if (read.old && !COME.has(p.t)) read.old.at += p.text.length
    return { ...p, tokens: cut }
  })
}
function slice(tokens, from, to) {
  const out = []
  let at = 0
  for (const t of tokens) {
    const content = t.content.slice(Math.max(0, from - at), Math.max(0, to - at))
    if (content) out.push({ ...t, content })
    at += t.content.length
  }
  return out
}

/** What a run of import statements gained, lost, and takes from elsewhere. */
function summary(before, after) {
  const names = all => new Map(all.flatMap(s => s.names).map(n => [`${n.scope} ${n.local}`, n]))
  const a = names(before), b = names(after), pick = ({ name, module }) => ({ name, module })
  return {
    added: [...b.values()].filter(n => !a.has(`${n.scope} ${n.local}`)).map(pick),
    removed: [...a.values()].filter(n => !b.has(`${n.scope} ${n.local}`)).map(pick),
    changed: [...b].filter(([k, n]) => a.has(k) && (a.get(k).module !== n.module || a.get(k).name !== n.name)).map(([k, n]) => ({ ...pick(n), was: pick(a.get(k)) })),
  }
}

/** The runs of rows of a hunk that hold nothing but imports, and at least one change. */
function importRuns(lang, rows, lo, hi, before, after) {
  const on = new Set([...before, ...after].flatMap(s => s.ids))
  const loud = new Set([...before, ...after].filter(s => s.effect).flatMap(s => s.ids).filter(i => rows[i].t !== 'ctx'))
  const changed = i => rows[i].t !== 'ctx'
  const passes = i => on.has(i) || !rows[i].text.trim() || (!changed(i) && !!lang.block && (lang.block.open.test(rows[i].text) || lang.block.close.test(rows[i].text)))
  const runs = []
  for (let i = lo; i < hi; i++) {
    if (!on.has(i)) continue
    let end = i, last = i
    while (end < hi && passes(end)) { if (on.has(end)) last = end; end++ }
    const ids = range(i, last + 1)
    if (ids.some(changed) && !ids.some(x => loud.has(x))) runs.push([i, last + 1])
    i = last
  }
  // nothing else changed in this hunk: the lines around the imports have nothing to explain
  if (runs.length === 1 && !range(lo, hi).some(i => changed(i) && (i < runs[0][0] || i >= runs[0][1]))) return [[lo, hi]]
  return runs
}
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k)

/**
 * The same rows, fewer of them. Rows it is not sure about come back untouched.
 *
 * @param {Row[]} rows     what `parsePatch` returns
 * @param {object} options path: chooses the language · foldImports, mergeImports, mergeLines, renames, foldIndents, wraps: the
 *                         rules, all on · maxWidth: no merged line longer than this · oldText, newText: the whole file before and
 *                         after, to check a rename beyond the lines the patch shows
 */
export function condense(rows, options = {}) {
  const on = { foldImports: true, foldIndents: true, mergeImports: true, mergeLines: true, renames: true, wraps: true, maxWidth: 160, ...options }
  const lang = languageOf(on.path), used = new Set(), merged = new Map(), folds = [], imported = new Set()
  const shifted = on.foldIndents && FREE_INDENT.test(on.path || '') ? gatherShifted(rows, text => !!lang?.start.test(text)) : { rows, runs: [] }
  const wrapped = on.wraps && FREE_BREAKS(on.path || '') ? gatherWrapped(shifted.rows, shifted.runs, on.path, text => !!lang?.start.test(text)) : { ...shifted, wraps: [] }
  rows = wrapped.rows
  const put = (at, ids, row) => {
    if (ids.some(i => used.has(i))) return
    ids.forEach(i => used.add(i))
    merged.set(at, { t: 'mix', ...row, from: [...ids].sort((a, b) => a - b).map(i => rows[i]) })
  }
  for (const [a, b] of shifted.runs) {
    const lines = range(a, b).filter(i => rows[i].t === 'add' && rows[i].text.trim()), base = Math.min(...lines.map(i => leadOf(rows[i].text).length))
    const [sign, ...step] = stepOf(rows[lines[0] - 1].text, rows[lines[0]].text), gained = sign === '+', by = step.length
    // the piece stands at the same place on every line of the block, so that it draws one straight edge
    const edge = gained ? base - by : base, piece = step.join('')
    for (let i = a; i < b; i++) {
      if (rows[i].t !== 'del') continue
      const { text } = rows[i + 1], split = at => [text.slice(0, at), text.slice(at + (gained ? by : 0))]
      const old = ([head, tail]) => gained ? head + tail : head + piece + tail
      // tabs and spaces mixed: the piece may only fit right before the code
      const fits = split(edge), [head, tail] = old(fits) === rows[i].text && (!gained || text.startsWith(piece, edge)) ? fits : split(leadOf(text).length - (gained ? by : 0))
      const parts = text.trim() ? [{ t: 'same', text: head }, { t: gained ? 'add' : 'del', text: piece, as: 'indent' }, { t: 'same', text: tail }].filter(p => p.text) : [{ t: 'same', text }]
      put(i, [i, i + 1], { kind: 'indented', parts, old: rows[i].old, new: rows[i + 1].new })
    }
    folds.push({ a, b, kind: 'indent', by: gained ? by : -by })
  }
  for (const { cut, one, lines, places } of wrapped.wraps) {
    // the layout of the new code is the one to show: its lines when it was cut, its only line when it was joined
    if (cut) lines.forEach((i, k) => {
      if (places[k]) put(i, k ? [i] : [one, i], { kind: 'wrapped', parts: [{ t: 'same', text: rows[i].text }], ...(k ? {} : { old: rows[one].old }), new: rows[i].new })
    })
    else {
      const parts = joinedParts(rows[one].text, lines.map(i => rows[i].text), places)
      if (parts.reduce((n, p) => n + p.text.length, 0) <= Math.max(on.maxWidth, rows[one].text.length)) put(one, [...lines, one], { kind: parts.length > 1 ? 'merged' : 'wrapped', parts, old: rows[lines[0]].old, new: rows[one].new })
    }
  }
  if (lang) {
    for (let lo = 0; lo < rows.length; lo++) {
      if (rows[lo].t !== 'hunk') continue
      let hi = lo + 1
      while (hi < rows.length && rows[hi].t !== 'hunk') hi++
      const ids = range(lo + 1, hi), inBlock = !!lang.block && lang.block.open.test((HUNK.exec(rows[lo].text)?.[5] || '').trim())
      const before = statements(lang, rows, ids.filter(i => rows[i].t !== 'add'), inBlock)
      const after = statements(lang, rows, ids.filter(i => rows[i].t !== 'del'), inBlock)
      for (const n of [...before, ...after].flatMap(s => s.names)) imported.add(n.local.split(' ').pop())
      if (on.foldImports) {
        for (const [a, b] of importRuns(lang, rows, lo + 1, hi, before, after)) {
          const inside = all => all.filter(s => s.ids[0] >= a && s.ids.at(-1) < b)
          folds.push({ a, b, kind: 'imports', ...summary(inside(before), inside(after)) })
        }
      }
      if (on.mergeImports) mergeImports(rows, before, after, on.maxWidth, put)
    }
  }
  const renames = lang && on.renames ? findRenames(rows, used, on, imported) : new Map()
  mergeLines(rows, used, renames, on, put)

  const shown = (a, b) => range(a, b).flatMap(i => merged.has(i) ? [merged.get(i)] : used.has(i) ? [] : [rows[i]])
  const out = []
  let at = 0
  for (const { a, b, ...names } of folds.sort((x, y) => x.a - y.a)) {
    out.push(...shown(at, a))
    const inside = shown(a, b)
    out.push(...(inside.length > 1 ? [{ t: 'fold', ...names, rows: inside }] : inside))
    at = b
  }
  out.push(...shown(at, rows.length))
  const told = new Set()
  for (const p of out.flatMap(r => r.rows || [r]).flatMap(r => r.parts || [])) {
    if (p.t !== 'was' || told.has(p.text)) continue
    p.first = true
    told.add(p.text)
  }
  return out
}
