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

Or get a page: `git diff main | litediff --html > review.html`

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

In any other file, lines that only gained or lost one piece are still merged.

<details>
<summary>See PHP, Python and Go</summary>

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

## Use it in your tool

One file, no dependency, no DOM. It works in Node and in the browser, and takes the patches of the GitHub API as they are.

```js
import { parsePatch, condense } from 'litediff'
import { renderHtml } from 'litediff/render'
import 'litediff/litediff.css'

const rows = condense(parsePatch(patch), { path: 'src/Basket.tsx' })
element.innerHTML = renderHtml(rows)
```

Already have your own diff view? Keep it. `condense` returns plain rows:

| Row | What it is |
|---|---|
| `{ t: 'add' \| 'del' \| 'ctx' \| 'hunk', old, new, text }` | A line, untouched |
| `{ t: 'mix', kind, old, new, parts, from }` | Several lines shown as one. `kind` is `merged`, `moved`, `renamed` or `replaced`; `from` holds the original lines |
| `{ t: 'fold', added, removed, changed, rows }` | A block of imports. `rows` is what opening it shows |

`renamesIn(rows)` lists the new names, each once. The options are described in [`litediff.d.ts`](src/litediff.d.ts).

For syntax colours, give `renderHtml` a `highlight(text)` function that returns HTML, built on Shiki, Prism or highlight.js.

## Contribute

Every picture above is made from a real before and after in [`examples/`](examples), and the tests play the same examples.

```sh
npm test                 # nothing to install
npm run examples         # after a change in examples/ or in the rules: read what changed
npm install && npm run screenshots
```

This repository uses SHA-256 object names: clone it with git 2.29 or later.

A diff that still tires your eyes? [Open an issue](https://github.com/Th3Mouk/LiteDiff/issues/new) with the lines before and after. That is the best contribution there is.

## Release

*Actions → Release → Run workflow*, then choose `patch`, `minor` or `major`. The version, the tests, npm, the tag and the GitHub release follow on their own. No token is stored: npm trusts the workflow itself, and signs where each version comes from. Check it with `npm audit signatures`.

## Licence

[MIT](LICENSE)
