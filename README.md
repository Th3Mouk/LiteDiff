<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.png">
    <img src="assets/banner-light.png" width="720" alt="LiteDiff. The best possible diff for a human brain.">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/Th3Mouk/LiteDiff/actions/workflows/ci.yml"><img src="https://github.com/Th3Mouk/LiteDiff/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/litediff"><img src="https://img.shields.io/npm/v/litediff" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-2ea44f" alt="No dependency">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT licence"></a>
</p>

A line diff makes you compare two lines to find the one word that changed. Over a whole review, that is a lot of reading for nothing.

LiteDiff takes the diff you already have and removes what your brain should not have to process: **renames, imports, and lines that only gained or lost one piece**. Every original line stays within reach.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/renames-dark.png">
  <img src="assets/renames-light.png" alt="A variable renamed on six lines. In git diff, fourteen red and green lines. In LiteDiff, the rename is told once and the only real change, a new caffeine field, stands out.">
</picture>

One variable got a better name, and one field was added. Which view shows you the field?

## Try it

```sh
git diff | npx litediff
```

Make it your git pager:

```sh
npm install --global litediff
git config --global pager.diff "litediff --color | less -R"
```

## What it does

### Renamed is not replaced

A **rename** is told once, then the new name is enough. LiteDiff only says *renamed* when it sees the declaration change its name and the old name is gone.

When the code starts using **another thing**, such as a different component, it says *replaced*, in another colour. The two look the same in a line diff, and they do not deserve the same attention.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/replaced-dark.png">
  <img src="assets/replaced-light.png" alt="The component Card gives way to ProductTile, another import. LiteDiff says Replaced.">
</picture>

### Imports in one line

A block of imports becomes the list of names it gained and lost. Open it to read the lines.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/imports-dark.png">
  <img src="assets/imports-light.png" alt="Eight lines of changed imports become one line with four added names and three removed names.">
</picture>

Imports that only changed places say so, and nothing more.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/moved-imports-dark.png">
  <img src="assets/moved-imports-light.png" alt="Five reordered imports become one line: reordered, nothing else changed.">
</picture>

### In your language

| | Renames | Imports |
|---|:-:|:-:|
| JavaScript, TypeScript, JSX, Vue, Svelte, Astro | ✓ | ✓ |
| PHP | ✓ | ✓ |
| Python | ✓ | ✓ |
| Go | ✓ | ✓ |
| Rust | ✓ | ✓ |

In any other file, lines that only gained or lost one piece are still merged.

<details>
<summary>See PHP, Python, Go and Rust</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/php-dark.png">
  <img src="assets/php-light.png" alt="A PHP class before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/python-dark.png">
  <img src="assets/python-light.png" alt="A Python function before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/go-dark.png">
  <img src="assets/go-light.png" alt="A Go function before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/rust-dark.png">
  <img src="assets/rust-light.png" alt="A Rust function before and after LiteDiff.">
</picture>

</details>

## What it never hides

A lighter diff is only useful if you can trust it. When LiteDiff is not sure, it leaves the lines as git wrote them.

- **Imports that run code**, such as `import "./reset.css"` or Go's `_ "driver"`: their order matters.
- **Changed values and operators**: `3` that becomes `5`, `>` that becomes `>=`, a new `!`.
- **Indentation**, which is meaning in Python.
- **A name imported from another module**: it is marked, with both modules.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/kept-dark.png">
  <img src="assets/kept-light.png" alt="Reordered CSS imports and changed numbers: LiteDiff leaves the diff untouched.">
</picture>

LiteDiff reads text, it does not compile your code. Two limits to know:

- It sees what the patch shows. Give it the whole files (`oldText`, `newText`) and it checks renames against them.
- Reordering ordinary imports is called harmless. A JavaScript or Python module that does something when it is first loaded can prove that wrong.

Why no language server or syntax tree? A diff holds pieces of files, without the project around them. A language server needs that project, and [tree-sitter](https://tree-sitter.github.io) would add about 6 MB to a 25 kB library. On the import lines of 698 files from real pull requests, both readings agreed on 4,309 lines and differed on 2.

## Bring your own interface

LiteDiff decides **what** to show. How it looks is yours: React, Vue, Svelte, a terminal, an editor. The package holds no markup, no style and no dependency.

```js
import { parsePatch, condense, renamesIn } from 'litediff'

const rows = condense(parsePatch(patch), { path: 'src/Basket.tsx' })   // a patch of the GitHub API works as it is
const names = renamesIn(rows)                                          // [{ was: 'data', now: 'profile', as: 'renamed', count: 6 }]
```

You get plain rows to draw:

| Row | What it is |
|---|---|
| `{ t: 'add' \| 'del' \| 'ctx' \| 'hunk', old, new, text }` | A line, untouched |
| `{ t: 'mix', kind, old, new, parts, from }` | Several lines shown as one. `kind` is `merged`, `moved`, `renamed` or `replaced`; `from` holds the original lines |
| `{ t: 'fold', added, removed, changed, rows }` | A block of imports. `rows` is what opening it shows |

A merged line is a list of `parts`, so drawing one takes a few lines. In React:

```jsx
const TAG = { add: 'ins', del: 'del', was: 'del', now: 'ins' }

const Line = ({ row }) => (
  <code>
    {row.parts.map(({ t, text }, i) => {
      const Tag = TAG[t] ?? 'span'
      return <Tag key={i} className={t}>{text}</Tag>
    })}
  </code>
)
```

What you would otherwise have to work out yourself:

- **Syntax colours**: `withTokens(row, newTokens, oldTokens)` cuts the tokens of your highlighter along the parts. Shiki's fit as they are. `textOf(row)` and `textOf(row, 'old')` give the lines to colour.
- **Old names**: a part `was` carries `first: true` the first time its name is seen. For a rename, drawing the old name only there is enough.
- **Comments on a line**: `row.new` and `row.old` are the line numbers of a merged row, and `row.from` its original lines.
- **A shortened patch**, as GitHub sends for very large files: pass `renames: false`, since nobody can tell that the old name is really gone.
- **No bundler**: `https://cdn.jsdelivr.net/npm/litediff` is one script that defines `LiteDiff`, with the same functions.
- Not in JavaScript? `git diff | litediff --json` gives the same rows to any program.
- Want the look of the pictures? They are drawn by [`examples/html.js`](examples/html.js) and [`examples/html.css`](examples/html.css): copy what you like.
- Every row and option is described in [`litediff.d.ts`](src/litediff.d.ts).

## Contribute

A diff that still tires your eyes, or one that hid something it should not have? **[Open an issue](https://github.com/Th3Mouk/LiteDiff/issues/new/choose) rather than a pull request**, with the lines before and after. That example is the best contribution there is: it becomes a test. [The guide](CONTRIBUTING.md) says how.

## Release

*Actions → Release → Run workflow*, then choose `patch`, `minor` or `major`. The version, the tests, npm, the tag and the GitHub release follow on their own. No token is stored: npm trusts the workflow itself, and signs where each version comes from. Check it with `npm audit signatures`.

## Licence

[MIT](LICENSE)
