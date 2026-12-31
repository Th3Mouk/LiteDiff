# Draw it your way

The package holds no markup, no style and no dependency. It gives you rows, you draw them.

```js
import { parsePatch, condense, renamesIn } from 'litediff'

const rows = condense(parsePatch(patch), { path: 'src/Basket.tsx' })   // a patch of the GitHub API works as it is
const names = renamesIn(rows)                                          // [{ was: 'data', now: 'profile', as: 'renamed', count: 6 }]
```

You get plain rows to draw:

| Row | What it is |
|---|---|
| `{ t: 'add' \| 'del' \| 'ctx' \| 'hunk', old, new, text }` | A line, untouched |
| `{ t: 'mix', kind, old, new, parts, from }` | Several lines shown as one. `kind` is `merged`, `moved`, `renamed`, `replaced`, `indented` or `wrapped`; `from` holds the original lines |
| `{ t: 'fold', kind: 'imports', added, removed, changed, rows }` | A block of imports. `rows` is what opening it shows |
| `{ t: 'fold', kind: 'indent', by, rows }` | A block that only moved sideways, by `by` characters, negative when it moved back. `rows` holds each of its lines, once |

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
- **Shifted blocks**: draw one line from `by` and `rows.length`, or [any other display](features.md#blocks-that-moved-sideways). In each line, the part `as: 'indent'` holds the spaces that came (`add`) or went (`del`), at the same column over the whole block.
- **Cut or joined lines**: a `wrapped` row is code that only got other line breaks: draw it like a line that did not change. Only the first line of a cut one has an `old` number.
- **Comments on a line**: `row.new` and `row.old` are the line numbers of a merged row, and `row.from` its original lines.
- **A shortened patch**, as GitHub sends for very large files: pass `renames: false`, since nobody can tell that the old name is really gone.
- **No bundler**: `https://cdn.jsdelivr.net/npm/litediff` is one script that defines `LiteDiff`, with the same functions.
- Not in JavaScript? `git diff | litediff --json` gives the same rows to any program.
- Want the look of the pictures? They are drawn by [`examples/html.js`](../examples/html.js) and [`examples/html.css`](../examples/html.css): copy what you like.
- Every row and option is described in [`litediff.d.ts`](../src/litediff.d.ts).
