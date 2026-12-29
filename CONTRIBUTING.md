# Contributing

**Please open an issue, not a pull request.**

LiteDiff is a small set of rules about what a human brain needs to see. Writing a rule is quick. Knowing which diffs it helps, and which ones it would make misleading, is the hard part, and that is what you can bring. A pull request opened without an issue may be closed with an invitation to open one.

## A good issue has an example

Describe the problem you met, or the change you would like, with an example that is **precise** and that anyone can **run again**:

1. **The code before**, as short as possible. A few lines are enough.
2. **The code after**.
3. **What LiteDiff shows**, and its version (`litediff --version`).
4. **What you would like to see**, and why it is easier to read or safer.

To get them, put the two versions in two files and run:

```sh
git diff --no-index before.ts after.ts | litediff --no-color --open
```

Change the names first if the code is private: rename the variables, keep the shape. Check that the example still shows the problem.

[Open an issue](https://github.com/Th3Mouk/LiteDiff/issues/new/choose)

## What comes first

1. **A diff that misleads**: something changed and LiteDiff hides it, or says *renamed* when it is not. Always the most urgent.
2. **A diff that is still tiring**: noise that could go without hiding anything.
3. **A new language**: give an example of its imports in each form it has, and of a renamed variable.

How the diff looks in your application is up to you: LiteDiff gives rows and draws nothing.

## What happens next

An accepted example joins [`examples/`](examples) or the tests, with its expected result. It is played on every change from then on, so the problem cannot come back.

## Working on the code

```sh
npm test                 # nothing to install
npm run examples         # after a change in examples/ or in the rules: read what changed
npm install && npm run screenshots
```

This repository uses SHA-256 object names: clone it with git 2.29 or later.

## Release

*Actions → Release → Run workflow*, then choose `patch`, `minor` or `major`. The version, the tests, npm, the tag and the GitHub release follow on their own. No token is stored: npm trusts the workflow itself, and signs where each version comes from. Check it with `npm audit signatures`.
