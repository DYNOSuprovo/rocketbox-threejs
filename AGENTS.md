# Notes for coding agents

Short rules for automated coding tools that work on this repository. [CONTRIBUTING.md](CONTRIBUTING.md) is the full guide and wins where the two differ; a person who contributes by hand needs only that file.

## The repository

- `src/`: the `rocketbox-threejs` loader, the npm package. TypeScript, strict.
- `demo/`: the gallery and viewer on GitHub Pages. Plain JavaScript, built with Vite.
- `pipeline/`: the conversion from the Rocketbox sources to glTF. It needs Blender and several GB of downloads.
- `examples/`: five stand-alone examples, each with its own `package.json`.
- `scripts/`: the checks CI runs and the release tooling.
- `docs/`: the API reference (`docs/api.md`) and the wiki pages.

## Checks

Node 22.12 or later, `npm install` at the root. Run the checks for the part you changed, and all of them pass before a pull request:

```bash
# src/
npm run lint && npm run typecheck && npm test && npm run test:min && npm run build:lib

# demo/
node --test 'demo/*.test.mjs'
npm run demo:build && npm run demo:smoke
node demo/test-site.mjs -- npm run demo:test:retry

# pipeline/, examples/, scripts/
node --test 'pipeline/*.test.mjs'
node --test examples/examples.test.mjs
node --test 'scripts/*.test.mjs'

# any Markdown file
node scripts/check-docs.mjs
```

The browser checks need Chromium once (`npx playwright install chromium --only-shell`) and run on the committed fixture, so they need no converted avatars. A check that takes `DEMO_URL` runs through `node demo/test-site.mjs -- <command>`; started on its own it finds no avatars and times out. More in [CONTRIBUTING.md](CONTRIBUTING.md#browser-checks-without-out).

## Rules

- **One topic.** Change what the issue asks for. No renames, refactors or tidying beside it.
- **Do not reformat.** Prettier formats only `src/`. Keep the hand formatting of the files you touch in `demo/`, `pipeline/`, `scripts/` and `examples/`, and never reformat a whole file.
- **A fix comes with a test that fails without it.** Run the new test on the old code and see it fail before you call it a test. A change to the loader's behaviour gets a test in `src/test/`.
- **Say what you ran.** In the pull request, list the commands you ran and what you could not check. Do not write that a case works unless you ran it.
- **Public API.** A new or changed export updates [docs/api.md](docs/api.md), and the README's quick start if it is affected.
- **README.** Change `README.md`; the translated `README.<language>.md` files may stay behind. Do not machine-translate them in a pull request about something else.
- **Changelog.** For a change users would notice, add one line to [CHANGELOG.md](CHANGELOG.md) under `## [Unreleased]`, at the end of the list of the section that fits (`### Added`, `### Changed`, `### Fixed`). Use the heading that is there; add one only when the section does not exist yet.
- **Dependencies.** Do not add, remove or upgrade a dependency unless the issue asks for it.
- **Size.** The built library is measured on every pull request. Do not edit `scripts/size-budget.json` unless the growth is meant, and say why in the pull request.

## Leave alone

- `cache/` and `out/` (sources and build output) and any `dist/`: never commit them, and do not run the Blender conversion to test a small change.
- The licence and credit files: `LICENSE`, `LICENSE-ROCKETBOX.md`, `CREDITS.md`, `CITATION.cff`.
- The release tooling (`scripts/publish-release.sh`, `scripts/check-release.mjs`, `pipeline/package.mjs`), versions in `package.json` and tags, unless the issue is about them.
- `.github/workflows/`, unless the issue is about them. There, every action is pinned by its full commit SHA, and the labeler workflow must never check out or run a pull request's code.
- Tests make no network requests. The demo counts visits through its own helper only and never sends text a visitor typed.

## Commits and pull requests

- Branch from `main`. The maintainer may point the pull request at the open release branch instead.
- Commit messages: a short summary in the imperative, sentence case, no prefix (`fix:`, `feat:`) and no trailing full stop. One topic per commit.
- Fill in the pull request template and link the issue: `Closes #12`, one line per issue.
