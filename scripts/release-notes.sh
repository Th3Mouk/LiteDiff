#!/bin/sh
# The commits since the last release, by kind. GitHub adds the merged pull requests, their authors and the link to the full diff.
set -eu
last=$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || true)
section() { # title, pattern of the commit type, "not" to take the others
  list=$(git log --no-merges --format='- %s (%h)' ${last:+"$last"..HEAD} | grep -vE '^- chore: release ' | grep ${3:+-v} -E "^- ($2)(\([^)]*\))?!?: " || true)
  [ -z "$list" ] || printf '## %s\n\n%s\n\n' "$1" "$(printf '%s\n' "$list" | sed -E "s/^- [a-z]+(\([^)]*\))?(!?): (.)/- \2\3/; s/^- !/- **Breaking:** /")"
}
section New feat
section Fixed fix
section Other 'feat|fix' not
