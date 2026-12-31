# Contributing to BloodSuno

Thank you for helping. You do not have to write code: a clear bug report, a track link that behaves badly or a better sentence in the docs helps too.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md). Contributions are released under the [MIT license](LICENSE). The [guidelines for every BloodApps app](https://github.com/BloodApps/BloodApps.github.io/blob/main/GUIDELINES.md) hold here too.

## In short

1. [Open or pick an issue](#issue-first) before anything larger than a typo.
2. Make a branch called `issue-<number>-<short-name>`.
3. Change one thing, and [run the tests](#tests).
4. Open a pull request against `main` with `Closes #<number>`.

## Your first contribution

1. Look for an issue with the label [good first issue](https://github.com/BloodApps/BloodSuno/labels/good%20first%20issue) or [help wanted](https://github.com/BloodApps/BloodSuno/labels/help%20wanted).
2. Write a comment that you want to work on it, so that nobody does the same work twice.
3. Fork the repository and [set it up](#set-up).
4. If you get stuck, ask in the issue. Unfinished work in a pull request is fine if the issue says so.

## Issue first

Every issue gets a type, a priority, an effort size and a status in the project before anyone starts. A pull request that is bigger than a typo links its issue with `Closes #<number>`. If an issue is missing, open it first, even if it is only a paragraph.

## Set up

You need the [Blood toolchain](https://github.com/BloodApps/BloodSuno), version 0.0.25 or newer, and Git:

```sh
git clone https://github.com/<you>/BloodSuno.git
cd BloodSuno
blood pkg fetch
blood check
blood test
```

`blood check` typechecks and checks ownership, `blood test` runs the tests. The tests use recorded song pages, so they need no network.

## Tests

```sh
blood test          # everything
blood test -k suno  # only tests matching "suno"
```

Add a test for a bug you fix or a feature you add, where that is possible. The download itself is tested against a stub HTTP client; one live end-to-end check runs by hand and is named in the pull request.

## Branches

Name the branch `issue-<number>-<short-name>`, for example `issue-42-filename-sanitize`. Branch from the current `main`.

## Commits

Commit messages follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<scope>): <description>

<body: what changed and why>
```

| Type | Use for |
|---|---|
| `feat` | a new feature |
| `fix` | a bug fix |
| `perf` | a change that makes something faster or smaller |
| `refactor` | a code change that neither adds a feature nor fixes a bug |
| `docs` | documentation only |
| `test` | tests only |
| `build` | packaging, dependencies |
| `ci` | GitHub workflows |
| `style` | formatting only |
| `revert` | taking back an earlier commit |
| `chore` | anything else |

The scope is optional: `tool`, `suno`, `http`, `tls`. Write the description in the imperative, start it in lower case, leave out the final period and keep the whole line within 72 characters. A hook checks the format.

A breaking change gets a `!` after the type or scope and a `BREAKING CHANGE:` footer.

```
feat(tool): add the dir argument to download_suno_track
fix(suno): accept song pages without an image_large_url
```

## Pull requests

- One topic per pull request, based on `main`.
- Link the issue with `Closes #<number>`.
- The title follows the same format as a commit message, because it becomes the commit message on `main`.
- Say what changed, why, how you checked it and what you could not test. Name the song link if you ran a real download.
- Update the docs if you change what they describe.
- Add a line to the changelog, see below.
- Do not add song pages, audio files, build output, secrets or private data. Recorded fixtures stay small: the JSON state, not the whole page.

CI must pass and all review comments must be resolved. **Only the maintainer merges**, always as a squash merge.

### AI-assisted contributions

You may use AI tools. You are the author, so:

- read and understand every line before you open the pull request
- run the tests and try the change yourself
- say in the pull request that you used AI, and for what

Pull requests and issues that nobody has read or tested will be closed.

## Changelog

[CHANGELOG.md](CHANGELOG.md) follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). A pull request that changes what a user sees adds a line under `Unreleased`, in the group `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` or `Security`. Write it for users, not for developers.

For a release, `Unreleased` becomes a section with the version and date, and a new empty `Unreleased` goes above it. Versions follow [Semantic Versioning](https://semver.org/).