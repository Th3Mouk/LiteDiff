/** The GraphQL call that commits the new version. Made through the API, the commit is signed by GitHub. */
import { readFileSync } from 'node:fs'

const { GITHUB_REPOSITORY: repositoryNameWithOwner, GITHUB_REF_NAME: branchName, GITHUB_SHA: expectedHeadOid } = process.env
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
console.log(JSON.stringify({
  query: 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { url } } }',
  variables: { input: {
    branch: { repositoryNameWithOwner, branchName }, expectedHeadOid, message: { headline: `chore: release ${version}` },
    fileChanges: { additions: ['package.json', 'package-lock.json'].map(path => ({ path, contents: readFileSync(path).toString('base64') })) },
  } },
}))
