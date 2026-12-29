# In the terminal

![git diff read through LiteDiff in a terminal](../assets/terminal.png)

Once, without installing anything:

```sh
git diff | npx litediff
```

As your git pager:

```sh
npm install --global litediff
git config --global pager.diff "litediff --color | less -R"
```

`git --no-pager diff` still gives you the plain diff.

## Options

| Option | What it does |
|---|---|
| `--indent=folded` | A block that only moved sideways is one line. The default |
| `--indent=edges` | Its first and last lines stay in sight |
| `--indent=lines` | All its lines, once each |
| `--open` | Shows what is inside every fold, imports too |
| `--raw` | Changes nothing, to compare |
| `--color`, `--no-color` | Keeps the colours in a pager, or never uses them |
| `--json` | The rows of every file, for any program |

To keep a choice, write it in the pager:

```sh
git config --global pager.diff "litediff --color --indent=edges | less -R"
```
