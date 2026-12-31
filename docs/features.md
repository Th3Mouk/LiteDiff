# What LiteDiff does

Each rule can be turned off, alone: `condense(rows, { foldIndents: false })`.

| Rule | Option | Languages |
|---|---|---|
| [Renamed, or replaced](#renamed-is-not-replaced) | `renames` | JavaScript, TypeScript, JSX, Vue, Svelte, Astro, PHP, Python, Go, Rust |
| [Imports in one line](#imports-in-one-line) | `foldImports`, `mergeImports` | The same ones |
| [Blocks that moved sideways](#blocks-that-moved-sideways) | `foldIndents` | All of these except Python, plus Java, Kotlin, C, C++, C#, Swift, Dart, Ruby, Lua, CSS, HTML, JSON, SQL, Terraform, GraphQL |
| [Lines cut or joined](#lines-cut-or-joined) | `wraps` | The languages of the line above, plus Python |
| [One piece more, or less](#one-piece-more-or-less) | `mergeLines` | Any text |

## Renamed is not replaced

A **rename** is told once, then the new name is enough. LiteDiff only says *renamed* when it sees the declaration change its name and the old name is gone.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/renames-dark.png">
  <img src="../assets/renames-light.png" alt="A variable renamed on six lines, told once.">
</picture>

When the code starts using **another thing**, such as a different component, it says *replaced*, in another colour. The two look the same in a line diff, and they do not deserve the same attention.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/replaced-dark.png">
  <img src="../assets/replaced-light.png" alt="The component Card gives way to ProductTile, another import. LiteDiff says Replaced.">
</picture>

LiteDiff sees what the patch shows. Give it the whole files (`oldText`, `newText`) and it checks renames against them.

## Imports in one line

A block of imports becomes the list of names it gained and lost. Open it to read the lines.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/imports-dark.png">
  <img src="../assets/imports-light.png" alt="Eight lines of changed imports become one line with four added names and three removed names.">
</picture>

Imports that only changed places say so, and nothing more.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/moved-imports-dark.png">
  <img src="../assets/moved-imports-light.png" alt="Five reordered imports become one line: reordered, nothing else changed.">
</picture>

## Blocks that moved sideways

Put an `if` around ten lines and git shows you all ten, twice. LiteDiff folds those that only moved. What changed inside the block stays in sight, in its place.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/indented-dark.png">
  <img src="../assets/indented-light.png" alt="An if goes around ten lines; nine of them are folded into one.">
</picture>

It works both ways, for example when a condition becomes an early return.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/outdented-dark.png">
  <img src="../assets/outdented-light.png" alt="A PHP condition becomes an early return; the eight lines it held are folded into one.">
</picture>

There are three ways to show such a block. `folded` is the default; `edges` keeps its first and last lines, `lines` keeps them all. `»` and `«` stand where the spaces came or went.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/indent-displays-dark.png">
  <img src="../assets/indent-displays-light.png" alt="The same change shown folded, with its edges, and with all its lines.">
</picture>

In the terminal, choose with `--indent=edges`. In your interface, you draw the block as you like: the rows hold everything the three need.

A block is folded from three lines on. The lines stay as git wrote them:

- in Python, YAML, Markdown and any language not listed above, where an indentation may mean something;
- when a text over several lines starts or ends nearby, because its spaces count;
- when the block also went past another statement: it did not only move sideways.

## Lines cut or joined

Give a component one more property and the formatter puts them all on their own line. Git then shows everything as new. LiteDiff shows the new layout, and marks only what was added.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/wrapped-dark.png">
  <img src="../assets/wrapped-light.png" alt="A one-line component is cut into seven lines and gains a label. In git diff, eight red and green lines. In LiteDiff, only the label is green.">
</picture>

It works both ways: when the new code is a single line, you get that line, with what it lost in its place.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/joined-dark.png">
  <img src="../assets/joined-light.png" alt="A PHP call over six lines becomes one line. LiteDiff shows that line, with the argument it lost struck through.">
</picture>

The comma that ends the last item comes and goes with the layout, so it is not marked. The lines stay as git wrote them:

- when an item also changed: only whole items may come or go;
- near a comment, a text over several lines, a lone `return`, or the text of a page, where a line break may count;
- in Python and Rust, when a last comma would turn `(a)` into a list of one;
- when the joined line, with what it lost, would be longer than `maxWidth`.

## One piece more, or less

A line that only gained or lost one piece is shown once, with that piece marked. In the first picture of this page, it is how `caffeine` stands out.

## In your language

<details>
<summary>See PHP, Python, Go and Rust</summary>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/php-dark.png">
  <img src="../assets/php-light.png" alt="A PHP class before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/python-dark.png">
  <img src="../assets/python-light.png" alt="A Python function before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/go-dark.png">
  <img src="../assets/go-light.png" alt="A Go function before and after LiteDiff.">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/rust-dark.png">
  <img src="../assets/rust-light.png" alt="A Rust function before and after LiteDiff.">
</picture>

</details>

## What it never hides

- **Imports that run code**, such as `import "./reset.css"` or Go's `_ "driver"`: their order matters.
- **Changed values and operators**: `3` that becomes `5`, `>` that becomes `>=`, a new `!`.
- **Indentation that has a meaning**, as in Python.
- **A name imported from another module**: it is marked, with both modules.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/kept-dark.png">
  <img src="../assets/kept-light.png" alt="Reordered CSS imports and changed numbers: LiteDiff leaves the diff untouched.">
</picture>

LiteDiff reads text, it does not compile your code. Two limits to know:

- Reordering ordinary imports is called harmless. A JavaScript or Python module that does something when it is first loaded can prove that wrong.
- A text over several lines that starts and ends outside the patch cannot be told from code.

### Why no syntax tree?

A diff holds pieces of files, without the project around them. A language server needs that project, and [tree-sitter](https://tree-sitter.github.io) would add about 6 MB to a 40 kB library. On the import lines of 698 files from real pull requests, both readings agreed on 4,309 lines and differed on 2.
