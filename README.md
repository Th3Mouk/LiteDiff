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

LiteDiff takes the diff you already have and removes what your brain should not have to process: **renames, imports, blocks that only moved sideways, lines that were only cut or joined, and lines that only gained or lost one piece**. Every original line stays within reach.

### A rename is told once

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/renames-dark.png">
  <img src="assets/renames-light.png" alt="A variable renamed on six lines. In git diff, fourteen red and green lines. In LiteDiff, the rename is told once and the only real change, a new caffeine field, stands out.">
</picture>

One variable got a better name, and one field was added. Which view shows you the field?

### A block that only moved sideways is one line

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/indented-dark.png">
  <img src="assets/indented-light.png" alt="An if goes around ten lines. In git diff, twenty-two red and green lines. In LiteDiff, the nine lines that only got indented are folded into one, and the value that changed inside the block stays in sight.">
</picture>

An `if` went around the block, and `10` became `5`. Only one of these views tells you.

### Imports become a list of names

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/imports-dark.png">
  <img src="assets/imports-light.png" alt="Eight lines of changed imports become one line with four added names and three removed names.">
</picture>

[See everything it does](docs/features.md), in JavaScript, TypeScript, PHP, Python, Go, Rust and more.

## Try it

```sh
git diff | npx litediff
```

Like it? [Make it your git pager](docs/terminal.md).

## Put it in your interface

LiteDiff decides **what** to show. How it looks is yours: React, Vue, Svelte, a terminal, an editor. 40 kB, no dependency, no markup, no style.

```js
import { parsePatch, condense } from 'litediff'

const rows = condense(parsePatch(patch), { path: 'src/Basket.tsx' })   // plain rows, ready to draw
```

[How to draw them](docs/interface.md), with syntax colours and comments on the lines.

## You can trust it

A lighter diff is only useful if it never misleads. When LiteDiff is not sure, it leaves the lines as git wrote them, and every original line stays within reach. [What it never hides](docs/features.md#what-it-never-hides).

## Contribute

A diff that still tires your eyes, or one that hid something it should not have? **[Open an issue](https://github.com/Th3Mouk/LiteDiff/issues/new/choose) rather than a pull request**, with the lines before and after: that example becomes a test. [The guide](CONTRIBUTING.md) says how.

## Licence

[MIT](LICENSE)
