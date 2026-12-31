import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { condense, parseDiff, parsePatch, renamesIn, textOf, withTokens } from '../src/litediff.js'
import { renderText } from '../bin/terminal.js'
import { renderHtml } from '../examples/html.js'
import { code, inside, kinds, patch, run, sourceRows } from './helpers.js'

test('a removed line that starts with "-- " is not taken for a file header', () => {
  const [file, ...rest] = parseDiff('diff --git a/q.sql b/q.sql\n--- a/q.sql\n+++ b/q.sql\n@@ -1,2 +1,2 @@\n--- old\n+++ new\n select 1\n')
  assert.equal(rest.length, 0)
  assert.deepEqual(file.rows.map(r => r.t + ' ' + r.text), ['hunk @@ -1,2 +1,2 @@', 'del -- old', 'add ++ new', 'ctx select 1'])
})

test('new, deleted, renamed and binary files keep their name', () => {
  const files = parseDiff('diff --git a/a.js b/a.js\nnew file mode 100644\n--- /dev/null\n+++ b/a.js\n@@ -0,0 +1 @@\n+x\n\\ No newline at end of file\ndiff --git a/b.js b/b.js\ndeleted file mode 100644\n--- a/b.js\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\ndiff --git a/c.js b/d.js\nsimilarity index 100%\nrename from c.js\nrename to d.js\ndiff --git a/i.png b/i.png\nBinary files a/i.png and b/i.png differ\n')
  assert.deepEqual(files.map(f => [f.oldPath, f.path, f.rows.length]), [['a.js', 'a.js', 2], ['b.js', 'b.js', 2], ['c.js', 'd.js', 0], ['i.png', 'i.png', 0]])
})

test('an import that runs code is never folded, dimmed nor merged', () => {
  assert.deepEqual(kinds(run('a.ts', ['-import "./a.css";', ' import "./b.css";', '+import "./a.css";'])), ['del', 'ctx', 'add'])
  const rows = run('a.go', [' import (', '-\t_ "example.com/driver"', '+\t_ "example.com/other"', ' )'])
  assert.ok(!rows.some(r => r.t === 'fold'))
})

test('a commented import is left alone', () => {
  assert.deepEqual(kinds(run('a.ts', ['-import { a, b } from "m"; // keep b', '+import { b, a } from "m"; // keep b'])), ['del', 'add'])
})

test('the same name from another module is told', () => {
  const fold = run('a.ts', ['-import { price } from "old/price";', '+import { price } from "new/price";']).find(r => r.t === 'fold')
  assert.deepEqual([fold.added, fold.removed], [[], []])
  assert.deepEqual(fold.changed, [{ name: 'price', module: 'new/price', was: { name: 'price', module: 'old/price' } }])
  assert.match(renderText([fold]), /old\/price → new\/price/)
})

test('a value import that becomes a type import is a change', () => {
  const fold = run('a.ts', ['-import { Tea } from "tea";', '+import { type Tea } from "tea";', ' import { z } from "zod";']).find(r => r.t === 'fold')
  assert.deepEqual(fold.changed.map(n => n.name), ['type Tea'])
})

test('default, namespace and several-line imports', () => {
  const [, fold] = run('a.tsx', ['-import React, { useState, useMemo } from "react";', '-import * as z from "zod";', '+import React, { useMemo } from "react";', '+import * as z from "zod/mini";'])
  assert.equal(code(fold.rows.find(r => r.kind === 'merged')), 'import React, { <del:useState, >useMemo } from "react";')
  const long = run('a.ts', ['-import { a, b } from "m";', '+import {', '+    a,', '+    b,', '+    c,', '+} from "m";'])
  assert.equal(code(inside(long).find(r => r.kind === 'merged')), 'import { a, b<add:, c> } from "m";')
})

test('code next to the imports is never hidden in the fold', () => {
  const rows = run('a.ts', ['-import { a } from "m";', '+import { b } from "m";', ' import { z } from "zod";', ' ', '-start(1);', '+start(2);'])
  assert.deepEqual(rows.map(r => r.t), ['hunk', 'fold', 'ctx', 'del', 'add'])
})

test('a trait used in a PHP class is not an import', () => {
  assert.ok(!run('a.php', [' class A {', '-    use OldTrait;', '+    use NewTrait;', ' }']).some(r => r.t === 'fold'))
})

test('a rename needs two places, and both declarations in sight', () => {
  assert.deepEqual(kinds(run('a.ts', ['-const a1 = load();', '+const tea = load();'])), ['del', 'add'])
  assert.deepEqual(renamesIn(run('a.ts', ['-const a1 = load();', '-pour(a1);', '+const tea = load();', '+pour(tea);'])), [{ was: 'a1', now: 'tea', as: 'renamed', count: 2 }])
  assert.equal(renamesIn(run('a.php', ['-$n = strlen($a);', '-$m = strlen($b);', '+$n = mb_strlen($a);', '+$m = mb_strlen($b);']))[0].as, 'replaced')
})

test('an imported name is replaced, not renamed', () => {
  const rows = run('a.tsx', ['-import { Card } from "ui";', '+import { Tile } from "ui";', ' ', '-<Card>', '+<Tile>', ' x', '-</Card>', '+</Tile>'])
  assert.deepEqual(renamesIn(rows).map(n => n.as), ['replaced'])
})

test('no rename when the old name is still there, or the new one already was', () => {
  const lines = ['-const a1 = load();', '-pour(a1);', '+const tea = load();', '+pour(tea);']
  assert.deepEqual(renamesIn(run('a.ts', [...lines, ' log(a1);'])), [])
  assert.deepEqual(renamesIn(run('a.ts', [' log(tea);', ...lines])), [])
  assert.deepEqual(renamesIn(run('a.ts', lines, { newText: 'const tea = load();\npour(tea);\n// far below\nlog(a1);' })), [], 'the whole file knows better than the patch')
})

test('two names that become one are not a rename', () => {
  assert.deepEqual(renamesIn(run('a.ts', ['-f(a1);', '-g(a1);', '-f(b1);', '-g(b1);', '+f(tea);', '+g(tea);', '+f(tea);', '+g(tea);'])), [])
})

test('a changed value, a changed operator, an indentation stay two lines', () => {
  for (const [a, b] of [['wait(1000);', 'wait(5000);'], ['if (cups > max) stop();', 'if (cups >= max) stop();'], ['if (ready(tea)) pour();', 'if (!ready(tea)) pour();'], ['  pour(tea, cup);', '      pour(tea, cup);'], ['});', '}, []);']]) {
    assert.deepEqual(kinds(run('a.ts', [`-${a}`, `+${b}`])), ['del', 'add'], a)
  }
})

test('a merged line reads as the old one without what was added, as the new one without what was removed', () => {
  const words = ['tea', 'cup', '(', ')', ', ', ' ', '"x"', '{', '}', '=', 'pot', '.']
  let seed = 7
  const pick = n => (seed = (seed * 48271) % 2147483647) % n
  const line = () => Array.from({ length: 3 + pick(9) }, () => words[pick(words.length)]).join('')
  let merged = 0
  for (let i = 0; i < 3000; i++) {
    const before = line(), cut = pick(before.length), after = pick(2) ? before.slice(0, cut) + line() + before.slice(cut) : before.replaceAll('tea', 'leaf')
    const twice = [before, `use(${before})`], next = [after, `use(${after})`]
    const source = parsePatch(patch(...twice.map(l => `-${l}`), ...next.map(l => `+${l}`))), rows = condense(source, { path: 'a.ts' })
    assert.deepEqual(new Set(sourceRows(rows)), new Set(source))
    for (const r of rows.filter(r => r.parts)) {
      merged++
      const side = drop => r.parts.filter(p => !drop.includes(p.t)).map(p => p.text).join('')
      assert.equal(side(['add', 'now']), r.from.find(x => x.t === 'del').text)
      assert.equal(side(['del', 'was']), r.from.find(x => x.t === 'add').text)
    }
  }
  assert.ok(merged > 500)
})

test('every rule can be turned off', () => {
  const lines = ['-import { a } from "m";', '-const b = 1;', '+import { a, c } from "m";', '+const b = 1, d = 2;']
  assert.deepEqual(run('a.ts', lines, { foldImports: false, mergeImports: false, mergeLines: false, renames: false, foldIndents: false, wraps: false }), parsePatch(patch(...lines)))
})

test('an unknown language still gets its lines merged, an empty patch gives nothing', () => {
  assert.deepEqual(kinds(run('notes.txt', ['-green tea', '+green tea and honey'])), ['merged'])
  assert.deepEqual(condense(parsePatch('')), [])
})

test('the code of a diff never becomes markup nor terminal commands', () => {
  const rows = run('a.ts', ['-import { a } from "<img src=x onerror=1>";', '+import { a, b } from "<img src=x onerror=1>";', '+\x1b]0;title\x07<script>'])
  assert.doesNotMatch(renderHtml(rows), /<img|<script/)
  assert.doesNotMatch(renderText(rows, { open: true }), /[\x07\x1b]/)
})

test('Rust: inner groups, renamed and re-exported names', () => {
  const [, fold] = run('a.rs', ['-use std::{fs, io::{self, Read}};', '+use std::{fs, io::{self, Read, Write}};', '-use crate::tea::Leaf;', '+use crate::tea::Leaf as TeaLeaf;', ' pub use crate::cup::*;'])
  assert.deepEqual(fold.added, [{ name: 'Write', module: 'std::io::Write' }, { name: 'Leaf as TeaLeaf', module: 'crate::tea::Leaf' }])
  assert.deepEqual(fold.removed, [{ name: 'Leaf', module: 'crate::tea::Leaf' }])
})

test('Rust: an import that goes under a condition, or into a module, is not just moved', () => {
  const lines = ['-use a::Tea;', ' use b::Cup;', ' #[cfg(test)]', '+use a::Tea;']
  assert.ok(!kinds(run('a.rs', lines)).includes('moved'))
  const fold = run('a.rs', ['-use a::Tea;', ' use b::Cup;', '+    use a::Tea;']).find(r => r.t === 'fold')
  assert.deepEqual([fold.added.length, fold.removed.length], [1, 1])
})

test('Rust: a mutable variable is renamed, a lifetime is left alone', () => {
  assert.deepEqual(renamesIn(run('a.rs', ['-let mut v = brew();', '-v.pour();', '+let mut pot = brew();', '+pot.pour();'])).map(n => n.as), ['renamed'])
  assert.deepEqual(kinds(run('a.rs', ["-fn a<'a>(x: &'a str) {}", "+fn a<'b>(x: &'b str) {}"])), ['del', 'add'])
})

test('the package draws nothing: no markup, no style, no dependency', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.ok(!Object.values(pkg.exports).some(x => /css|html/.test(JSON.stringify(x))))
  assert.equal(pkg.dependencies, undefined)
  assert.doesNotMatch(readFileSync(new URL('../src/litediff.js', import.meta.url), 'utf8'), /document\.|innerHTML|class=|\\x1b/)
})

test('each side of a merged import reads as it was written', () => {
  const lists = ['a, b, c', 'a', 'b, c', 'a, c, d', 'c, d, e', 'x, a, y, c', 'a, b', 'd']
  for (const old of lists) for (const now of lists) {
    const lines = [`import { ${old} } from "m";`, `import { ${now} } from "m";`]
    for (const r of inside(run('a.ts', [`-${lines[0]}`, `+${lines[1]}`])).filter(r => r.kind === 'merged')) assert.deepEqual([textOf(r, 'old'), textOf(r)], lines)
  }
})

test('the old name of a rename is marked where it is first seen', () => {
  const rows = run('a.ts', ['-const a1 = load();', '-pour(a1);', '+const tea = load();', '+pour(tea);'])
  assert.deepEqual(rows.flatMap(r => r.parts || []).filter(p => p.t === 'was').map(p => p.first), [true, undefined])
})

test('syntax colours are cut to the parts of a merged line, on both sides', () => {
  const row = run('a.ts', ['-pour(tea);', '+pour(tea, cup);'])[1], token = (content, color) => ({ content, color })
  const now = [token('pour', 'blue'), token('(tea, cup)', 'black'), token(';', 'grey')]
  assert.deepEqual(withTokens(row, now).map(p => [p.t, p.tokens]), [
    ['same', [token('pour', 'blue'), token('(tea', 'black')]], ['add', [token(', cup', 'black')]], ['same', [token(')', 'black'), token(';', 'grey')]]])
  const lost = run('a.ts', ['-pour(tea, cup);', '+pour(tea);'])[1]
  assert.deepEqual(withTokens(lost, [token('pour(tea);', 'black')], now)[1].tokens, [token(', cup', 'black')])
  assert.deepEqual(withTokens(row, [token('another line', 'red')])[1].tokens, [{ content: ', cup' }], 'tokens of another line are not used')
  assert.deepEqual(withTokens(row)[1].tokens, [{ content: ', cup' }])
})

test('the script for a page without modules gives the same functions', async () => {
  const { page } = await import('../scripts/global.js'), all = await import('../src/litediff.js')
  const LiteDiff = new Function(`${page()}; return LiteDiff`)()
  assert.deepEqual(Object.keys(LiteDiff).sort(), Object.keys(all).sort())
  assert.equal(LiteDiff.condense(parsePatch(patch('-green tea', '+green tea and honey')))[1].kind, 'merged')
})

const wrapped = ['-one(1);', '-two(2);', '-three(3);', '+if (ready) {', '+    one(1);', '+    two(2);', '+    three(3);', '+}']

test('a block that only moved sideways is one line, each side still exact', () => {
  const [, open, fold, close] = run('a.ts', wrapped)
  assert.deepEqual([open.text, fold.kind, fold.by, fold.rows.length, close.text], ['if (ready) {', 'indent', 4, 3, '}'])
  assert.deepEqual(fold.rows.map(r => [textOf(r, 'old'), textOf(r)]), [['one(1);', '    one(1);'], ['two(2);', '    two(2);'], ['three(3);', '    three(3);']])
  const back = run('a.ts', ['-if (ready) {', '-\tone(1);', '-\t\ttwo(2);', '-\tthree(3);', '-}', '+one(1);', '+\ttwo(2);', '+three(3);']).find(r => r.t === 'fold')
  assert.deepEqual([back.by, ...back.rows.map(r => textOf(r, 'old'))], [-1, '\tone(1);', '\t\ttwo(2);', '\tthree(3);'])
})

test('an indentation keeps its lines where it means something', () => {
  const plain = ['del', 'del', 'del', 'add', 'add', 'add', 'add', 'add']
  for (const path of ['a.py', 'a.yaml', 'Makefile', 'notes.md', '']) assert.deepEqual(kinds(run(path, wrapped)), plain, path)
  const text = l => l.replace('two(2);', 'const s = `two')
  assert.deepEqual(kinds(run('a.ts', wrapped.map(text))), plain, 'a text over several lines counts its spaces')
})

test('what changed inside a shifted block stays in sight, in its place', () => {
  const lines = ['a();', 'b();', 'c();', 'wait(1);', 'd();', 'e();', 'f();']
  const rows = run('a.ts', [...lines.map(l => `-${l}`), '+if (ready) {', ...lines.map(l => `+    ${l.replace('1', '5')}`), '+}'])
  assert.deepEqual(rows.slice(1).map(r => r.kind || r.text), ['if (ready) {', 'indent', 'wait(1);', '    wait(5);', 'indent', '}'])
})

test('a block that also went past a statement did not only move sideways', () => {
  assert.ok(!run('a.ts', ['-one(1);', '-two(2);', '-three(3);', ' save();', '+    one(1);', '+    two(2);', '+    three(3);']).some(r => r.t === 'fold'))
  assert.ok(run('a.ts', ['-    one(1);', '-    two(2);', '-    three(3);', ' }', '+one(1);', '+two(2);', '+three(3);']).some(r => r.t === 'fold'))
})

test('any shift gives back every line, whatever is around it', () => {
  let seed = 11
  const pick = n => (seed = (seed * 48271) % 2147483647) % n
  const words = ['a();', 'b();', '}', '{', '', 'c(1);', '    d();', '\te();', '  }']
  let folds = 0
  for (let i = 0; i < 4000; i++) {
    const lines = Array.from({ length: 4 + pick(8) }, () => words[pick(words.length)]), pad = ['    ', '\t', '  '][pick(3)]
    const moved = lines.flatMap(l => pick(8) ? [l && pad + l] : pick(2) ? [] : [l, 'new();'])
    const [from, to] = pick(2) ? [lines, moved] : [moved, lines], keep = pick(from.length + 1)
    const source = parsePatch(patch(...from.slice(0, keep).map(l => `-${l}`), pick(2) ? ' }' : ' stay();', ...from.slice(keep).map(l => `-${l}`), ...to.map(l => `+${l}`)))
    const rows = condense(source, { path: 'a.ts' }), back = sourceRows(rows)
    assert.equal(back.length, source.length)
    assert.deepEqual(new Set(back), new Set(source))
    for (const side of ['old', 'new']) {
      const read = all => all.filter(r => r.t !== (side === 'old' ? 'add' : 'del') && r.t !== 'hunk' && r[side]).map(r => [r[side], textOf(r, side)])
      const got = read(inside(rows)), want = new Map(read(source))
      assert.equal(got.length, want.size)
      for (const [n, text] of got) assert.equal(text, want.get(n))
    }
    folds += rows.filter(r => r.kind === 'indent').length
  }
  assert.ok(folds > 500, String(folds))
})

test('a chevron never moves the code, with spaces nor with tabs', () => {
  // the column where the code starts, tabs every 8
  const column = line => [...line.slice(0, line.search(/one|two|three/))].reduce((at, c) => c === '\t' ? at + 8 - at % 8 : at + 1, 0)
  for (const [path, pad] of [['a.ts', '    '], ['a.ts', '  '], ['a.go', '\t']]) for (const back of [false, true]) {
    const near = ['one()', 'two()', 'three()'].map(l => pad + l), far = near.map(l => pad + l), [from, to] = back ? [far, near] : [near, far]
    const rows = run(path, [...from.map(l => `-${l}`), ...to.map(l => `+${l}`)]), lines = renderText(rows, { indent: 'lines' }).split('\n').slice(1)
    assert.equal(lines.length, 3)
    for (const [i, line] of lines.entries()) {
      const code = line.slice(12)
      assert.equal(column(code), column(to[i]), JSON.stringify(line))
      assert.match(code, back ? /«/ : /»/)
    }
  }
})

test('a removed line stays before the added one, even when git wrote it after', () => {
  const lines = ['one(1);', 'two(2);', 'three(3);'], rows = run('a.ts', [...lines.map(l => `+${l}`), ' }', ...lines.map(l => `-    ${l}`)])
  assert.deepEqual(rows.find(r => r.kind === 'indent').rows.map(r => r.from.map(x => x.t).join()), ['del,add', 'del,add', 'del,add'])
})

const show = rows => inside(rows).filter(r => r.t !== 'hunk').map(r => (r.t === 'mix' ? r.kind : r.t) + ' ' + (r.parts ? code(r) : r.text))
const cutLines = (path, one, many) => run(path, [`-${one}`, ...many.map(l => `+${l}`)])
const joinLines = (path, many, one) => run(path, [...many.map(l => `-${l}`), `+${one}`])

test('a line cut into several shows its new lines, only the added one marked', () => {
  const rows = cutLines('a.tsx', '<Tea hot cup={size}>', ['<Tea', '    hot', '    cup={size}', '    label={{ text: "Tea" }}', '>'])
  assert.deepEqual(show(rows), ['wrapped <Tea', 'wrapped     hot', 'wrapped     cup={size}', 'add     label={{ text: "Tea" }}', 'wrapped >'])
  assert.deepEqual(rows.slice(1).map(r => [r.old, r.new]), [[1, 1], [undefined, 2], [undefined, 3], [undefined, 4], [undefined, 5]])
})

test('lines joined into one show that line, what it lost in its place', () => {
  const join = (many, one) => show(joinLines('a.ts', many, one))
  assert.deepEqual(join(['pour(', '    tea,', '    cup,', ');'], 'pour(tea, cup);'), ['wrapped pour(tea, cup);'])
  assert.deepEqual(join(['pour(', '    tea,', '    milk,', '    cup,', ');'], 'pour(tea, cup);'), ['merged pour(tea, <del:milk, >cup);'])
  assert.deepEqual(join(['pour(', '    milk,', '    tea,', ');'], 'pour(tea);'), ['merged pour(<del:milk, >tea);'])
  assert.deepEqual(join(['pour(', '    tea,', '    cup,', '    milk,', ');'], 'pour(tea, cup);'), ['merged pour(tea, cup<del:, milk>);'])
  assert.deepEqual(join(['const x = {', '    tea,', '    milk,', '};'], 'const x = { tea };'), ['merged const x = { tea<del:, milk> };'])
  assert.deepEqual(show(joinLines('a.tsx', ['<Tea', '    hot', '    milk', '/>'], '<Tea hot />')), ['merged <Tea hot <del:milk >/>'])
  assert.deepEqual(show(joinLines('a.tsx', ['<Tea', '    hot', '    milk', '>'], '<Tea hot>')), ['merged <Tea hot<del: milk>>'])
})

test('lines keep their two versions when a line break may count, or when an item changed', () => {
  const same = (path, one, many) => {
    assert.ok(!kinds(cutLines(path, one, many)).includes('wrapped'), one)
    assert.ok(!kinds(joinLines(path, many, one)).some(k => k === 'wrapped' || k === 'merged'), one)
  }
  same('a.ts', 'pour(tea, 3);', ['pour(', '    tea,', '    5,', ');'].map(l => l.replace('tea', 'leaf')))
  same('a.ts', 'pour("a  b", tea);', ['pour(', '    "a b",', '    tea,', ');'].map(l => l.replace('tea', 'leaf')))
  same('a.ts', '() => { return tea; }', ['() => {', '    return', '    tea;', '}'])
  same('a.ts', 'pour(tea, cup);', ['pour(', '    tea, // hot', '    cup,', ');'])
  same('a.ts', 'pour(`a`, b);', ['pour(', '    `a', '    `, b', ');'])
  same('a.tsx', '<b>{tea} {cup}</b>', ['<b>', '    {tea}', '    {cup}', '</b>'])
  same('a.tsx', '<b>hot tea</b>', ['<b>', '    hot tea', '</b>'])
  same('a.yaml', 'a: [tea, cup]', ['a: [', '    tea,', '    cup,', ']'])
  same('a.py', 'x = (tea)', ['x = (', '    tea,', ')'])
  same('a.py', 'x = cups[tea]', ['x = cups[', '    tea,', ']'])
  same('a.py', 'pour(tea, cup)', ['    pour(', '        tea,', '        cup,', '    )'])
  assert.deepEqual(show(joinLines('a.py', ['x = pour(', '    tea,', ')'], 'x = pour(tea)')), ['wrapped x = pour(tea)'])
  assert.deepEqual(show(joinLines('a.py', ['x = (', '    tea,', '    cup,', ')'], 'x = (tea, cup)')), ['wrapped x = (tea, cup)'])
})

test('any cut or join gives back every line, and only marks what came or went', () => {
  let seed = 5, seen = 0
  const pick = n => (seed = (seed * 48271) % 2147483647) % n, words = ['tea', 'cup', '"a, b"', '{ x: 1 }', 'f(2)', '[]', '...y']
  const bare = s => s.replace(/\s/g, '').replace(/,(?=[)\]}])/g, '')
  for (let i = 0; i < 4000; i++) {
    const items = Array.from({ length: 1 + pick(5) }, () => words[pick(words.length)]), [open, close] = [['pour(', ');'], ['x = { ', ' };'], ['[', '],']][pick(3)]
    const one = open + items.join(', ') + close, more = items.flatMap(x => pick(4) ? [x] : pick(2) ? ['new1', x] : [x, 'new2'])
    const many = [open.trim(), ...more.map((x, k) => `    ${x}${k < more.length - 1 || pick(2) ? ',' : ''}`), close.trim()]
    const noise = s => Array.from({ length: pick(3) }, (_, k) => `${s}other${k}();`), join = pick(2)
    const from = join ? many : [one], to = join ? [one] : many
    const source = parsePatch(patch(...noise('-'), ...from.map(l => `-${l}`), ...noise('-'), ...noise('+'), ...to.map(l => `+${l}`), ...noise('+')))
    const rows = condense(source, { path: 'a.ts' }), back = sourceRows(rows)
    assert.equal(back.length, source.length)
    assert.deepEqual(new Set(back), new Set(source))
    for (const r of rows) if (r.new) assert.equal(textOf(r), source.find(x => x.t !== 'del' && x.new === r.new).text)
    for (const side of ['old', 'new']) {
      const numbers = rows.map(r => r[side]).filter(Boolean)
      assert.deepEqual(numbers, [...numbers].sort((a, b) => a - b), 'the lines stay in order')
    }
    const mine = rows.filter(r => r.parts && !/other/.test(textOf(r)))
    if (!mine.length) continue
    seen++
    assert.equal(bare(mine.map(r => textOf(r, 'old')).join('')), bare(from.join('')))
  }
  assert.ok(seen > 3500, String(seen))
})
