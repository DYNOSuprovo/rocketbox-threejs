# Contributing

Thank you for helping. Bug reports, avatar problems, documentation fixes and pull requests are all welcome. Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Reporting problems

Use the issue templates:

- **Bug report:** the loader, the pipeline or the demo does something wrong.
- **Avatar problem:** one converted avatar looks or behaves wrong (missing texture, broken face shape, hair sorting, a bad simplification at `low`). Give the avatar id (such as `Business_Female_01`) and the level (`mid`, `low`, `full` or `high`); a screenshot helps a lot.
- **Feature request:** something the project should do.

Security problems go through [SECURITY.md](SECURITY.md), not public issues.

## Setting up

You need Node 22.12 or later.

```bash
git clone https://github.com/ch-bas/rocketbox-threejs.git
cd rocketbox-threejs
npm install
```

The repository is an npm workspace: the root holds the pipeline, the demo and the tooling; `src/` is the `rocketbox-threejs` loader package.

## The loader (`src/`)

```bash
npm run lint       # ESLint on src/, demo/, pipeline/*.mjs and scripts/; Prettier on src/
npm run format     # Prettier --write (src/ only)
npm run typecheck
npm test           # Vitest, no browser or GPU needed
npm run test:min   # the same tests on three r160, the lowest supported
npm run build:lib  # src/dist/
```

CI runs lint, typecheck, test (on the latest and on the lowest supported three) and build on every push and pull request; all must pass.

- TypeScript is strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`). Avoid `any`.
- The loader builds with TypeScript 7. ESLint parses with the TypeScript 5.9 installed at the root, because typescript-eslint does not support 7 yet; that copy is for linting only.
- Add or update a test in `src/test/` for any behaviour change. The tests build a tiny skinned avatar in memory (`src/test/fixture.ts`), so they need no converted files.
- A change to the public API must update [docs/api.md](docs/api.md) and the README's quick start if it is affected.

### The npm package

The Package workflow (`.github/workflows/package.yml`) packs the library the way `npm publish` would and checks the result on every push and pull request that touches `src/`:

```bash
node scripts/check-package.mjs            # all the checks, about 20 s
node --test scripts/check-package.test.mjs
```

- `npm pack --dry-run` in `src/`: the file list must equal [scripts/package-files.txt](scripts/package-files.txt). A difference is expected when you add, remove or rename a source file: run `node scripts/check-package.mjs --update` and commit the list.
- [publint](https://publint.dev/) (`--strict`) and [@arethetypeswrong/cli](https://github.com/arethetypeswrong/arethetypeswrong.github.io) (`--profile esm-only`, since the package has no CommonJS build) on the packed tarball.
- The tarball is installed into an empty project beside `three`, which is a peer dependency. There `import { loadAvatar } from 'rocketbox-threejs'` and `require('rocketbox-threejs')` must run in Node, the import must bundle with esbuild, and the types must check under the `nodenext` and the `bundler` module resolution.

The tools (publint, attw, esbuild, TypeScript) and the project's `three` and `@types/three` are in [scripts/package-check/](scripts/package-check/package.json): exact versions with a lockfile, so every run installs the same tree, and installed with `npm ci --ignore-scripts`, so no dependency's install script runs on your machine. Dependabot updates that folder. `--keep` leaves the temporary project in place to look at.
### The size budget

The Size workflow (`.github/workflows/size.yml`) measures the built library on every push and pull request that touches `src/` and writes a table to the job summary:

```bash
npm run build:lib
node scripts/size-budget.mjs              # measure and compare with scripts/size-budget.json
node --test scripts/size-budget.test.mjs
```

It takes the raw and the gzip size of each `.js` file in `src/dist`, and of a minified bundle that imports only `loadAvatar` with `three` left external (built with the root's Vite), which shows what tree shaking leaves. [scripts/size-budget.json](scripts/size-budget.json) holds the sizes at the last update, and the table shows each change against them.

- **What counts as over:** only the gzip size, and only past the growth the budget file allows (`allow`): a file may grow by 10% or by 500 bytes, whichever is more, and the bundle by 10%. Smaller growth shows as a difference, without a warning. A file that is not in the budget yet is listed as new, and a budget whose file is gone as gone; neither is a failure.
- **Updating the budget:** when the growth is meant, or to record a new file, run `npm run build:lib && node scripts/size-budget.mjs --update` and commit `scripts/size-budget.json` in the same pull request, with the reason in its description. `--update` writes the sizes as measured.
- **Report only, for now:** the job passes whatever the sizes; it warns and marks the rows that are over their limit. To make it fail, set `SIZE_BUDGET_ENFORCE: 'true'` in `.github/workflows/size.yml` (locally: `node scripts/size-budget.mjs --enforce`).
## The demo (`demo/`)

```bash
npm run demo                     # the dev server, with the avatars in out/
npm run demo:build               # the production build into dist/
node --test 'demo/*.test.mjs'    # the demo's unit tests
```

CI builds the demo on every push and pull request (the **Demo (build)** check, `.github/workflows/demo-build.yml`): the tests first, then `npm run demo:build -- --base /rocketbox-threejs/`, the base path the Pages deploy builds with. `npm run demo:build` is `demo/build.mjs`, a `vite build` that also fails when Vite warns that something the page needs is missing. Vite only warns, and exits 0, when code reads a member a module does not export through a namespace import (`THREE.Something` that a three.js update removed) or when a stylesheet points at a file that is not there; both break the page. Other warnings (a chunk over the size limit, for one) are printed, and shown as annotations on the run, without failing it. The build needs no avatars: without `out/` it writes the site alone.

### Browser checks without `out/`

```bash
npx playwright install chromium --only-shell   # once per Playwright version
npm run demo:build
npm run demo:smoke                                               # demo/smoke-test.mjs
node demo/leak-test.mjs --fixture                                # the leak check
node demo/test-site.mjs -- npm run demo:test:retry               # the retry check
npm run demo:test:avatar-retry                                   # an avatar, the gallery or clips that fail to load
npm run demo:test:context-loss                                   # a lost and restored WebGL context
node demo/test-site.mjs --avatars all -- npm run demo:test:scroll  # the scroll check
```

CI runs these on every push and pull request (the **Demo (browser smoke test)** check, `.github/workflows/demo-smoke.yml`). The smoke test opens the gallery in headless Chromium, opens an avatar from its card, waits for the viewer's first frame, steps to the next avatar and goes back. It fails on a console error, a page error, a request that fails or is refused, a thumbnail that does not load, or a canvas that is empty or shows no avatar (it reads the pixels back). The other five are [the demo checks](#the-demo-checks-demo) below.

None needs `out/`: `demo/test-site.mjs` serves `dist/` with the avatars of [demo/fixture/](demo/fixture/README.md), two reduced avatars and three clips (0.5 MB), under `/rocketbox-threejs/` as on GitHub Pages. `node demo/test-site.mjs -- <command>` runs any check that takes `DEMO_URL` on that site. `--avatars <n|all>` makes the gallery long, which the scroll check needs: the first n avatars of the catalogue, each one the fixture's female or male files under its own name, listed in memory (nothing is written). WebGL runs on the GPU on macOS and on SwiftShader, Chromium's software renderer, elsewhere, as on the CI runner; `DEMO_GL=swiftshader` forces it.

The fixture is committed. After a change to the build's output that the demo depends on, rebuild it from a real build with `node demo/make-fixture.mjs` and commit the result; `node --test 'demo/*.test.mjs'` checks the files against their manifests.

## The pipeline (`pipeline/`)

The conversion needs [Blender](https://www.blender.org/) 4.2 or later (tested with 5.3.1), run without its window. Set `BLENDER` to its executable if it is not in one of the usual places (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`). The pipeline is developed on macOS. Paths go through `node:path`; Linux and Windows are not tested yet.

```bash
node pipeline/download.mjs                 # sources into cache/ (several GB for the whole library)
npm run build                              # Blender + optimisation into out/
node pipeline/build.mjs --only Male_Adult_01
node pipeline/build.mjs --skip-blender     # re-optimise from out/raw/ without Blender
```

The pipeline's tests run on the root install (`npm install` above), without Blender or the downloads. CI runs them on every push and pull request (`.github/workflows/ci.yml`):

```bash
node --test 'pipeline/*.test.mjs'
```

Never commit the downloaded sources (`cache/`) or the build output (`out/`); both are in `.gitignore`. Converted `.glb` files are published as release assets.

When a change affects the output, say so in the pull request with numbers: file sizes from `out/report.json` before and after, and, for anything visible, a screenshot from the demo (`npm run demo`, `npm run screenshots`).

## The examples (`examples/`)

CI runs these tests on every push and pull request (`.github/workflows/ci.yml`). They run on the root install; only the avatar table's full set needs an install inside the example:

```bash
node --test examples/examples.test.mjs                            # dependencies, workflows, staged copies of the plain examples
node --test examples/react-avatar-table/avatar-manifest.test.mjs  # the avatar table's dev server: its avatar list and its 404s
(cd examples/react-avatar-table && npm ci && npm test)            # all the avatar table's tests, with its own Vite and React
node --test examples/face-tracking/framing.test.mjs               # the face tracking example's camera framing
```

## The docs check

```bash
node scripts/check-docs.mjs             # relative links, anchors, the translated READMEs
node scripts/check-docs.mjs --external  # every http(s) link; needs the network
node --test scripts/check-docs.test.mjs # the check's own tests
```

The first command runs on every push and pull request (`.github/workflows/docs.yml`), needs no install and prints each problem as `file:line: what is wrong`:

- a relative link or image must point at a file that exists, with the same upper and lower case, and an anchor (`#section`) at a heading of that file, by GitHub's anchor rules (also for headings that are not in Latin script);
- a reference link (`[text][label]`) must have its `[label]: …` definition;
- a `README.<language>.md` may be behind `README.md`, but must not differ from it. Section by section, everything a translation has must be in the English file: its headings, its code blocks (comments may be translated, the code may not; in a block without a language, the first column), its images and its link targets, in any order within the section. A heading, a changed line of code or a target that the English file does not have fails the check.

What `README.md` has and a translation lacks (a new section, code block, image or link) is only a warning, printed as `README.de.md:248: warning: behind README.md: missing link to docs/api.md#bounds-and-culling, README.md:248` and listed in the job summary. So a pull request may change `README.md` alone: translate what you can, and leave the rest to a later pull request. `--strict` makes the warnings fail; it is run before a release (see Releasing).

External links are checked every Monday (`.github/workflows/external-links.yml`), not on pull requests. A failure opens the issue "External links check failed" or updates it; the first run that passes closes it. A site that only refuses automated requests goes into `externalSkip` in `scripts/check-docs.config.json`, with the reason. A link to this repository's compare, release, tree or blob page for the tag of the version in `package.json` is skipped while that tag does not exist ("skipped: not tagged yet"), and checked once the release is cut.
## The demo checks (`demo/`)

The demo has headless browser checks (Playwright). Run as below they use the converted avatars in `out/` (`npm run build`); CI runs them in Chromium on the fixture avatars instead (see [Browser checks without `out/`](#browser-checks-without-out)).

```bash
npx playwright install chromium webkit   # once
npm run demo:test:scroll                 # scroll position and focus when an avatar opens and closes
BROWSER=webkit npm run demo:test:scroll  # the same in WebKit
npm run demo:test:retry                  # a viewer script that fails to load, offline, no WebGL
BROWSER=webkit npm run demo:test:retry   # the same in WebKit
npm run demo:test:avatar-retry           # an avatar, the gallery or clips that fail to load (fixture site, Chromium)
npm run demo:test:context-loss           # a lost and restored WebGL context (fixture site, Chromium)
```

Each starts the demo on a free port; `DEMO_URL=http://localhost:5173/` uses a server that is already running.

## Code style

- ESLint and Prettier settings are in `eslint.config.mjs`, `.prettierrc.json` and `.editorconfig`. Prettier formats only `src/`; keep the hand formatting of the pipeline, demo, script and example files you touch, and do not reformat a whole file.
- Plain, precise English in comments and docs. Measured numbers over adjectives.

## Workflows, shell scripts and labels

A change under `.github/workflows/` or to `scripts/*.sh` is checked by `.github/workflows/lint-workflows.yml` with [actionlint](https://github.com/rhysd/actionlint) 1.7.12 and [ShellCheck](https://github.com/koalaman/shellcheck) 0.12.0. To run them locally, download both from their release pages (or use your package manager), put them on your `PATH` and run, from the repository root:

```bash
actionlint                  # every workflow file; with shellcheck on the PATH, their run: scripts too
shellcheck scripts/*.sh
```

In a workflow, pin every action by its full commit SHA with the version in a comment, as the existing ones do.

A pull request gets its area labels (`library`, `demo`, `pipeline`, `examples`, `documentation`, `ci`) from the paths it changes: `.github/labeler.yml` maps paths to labels, and `.github/workflows/labeler.yml` applies them. That workflow starts when a pull request's CI run is requested (`workflow_run`) and runs with a token that may write labels, so it must never check out or run the pull request's code. To label by hand, run it from Actions > Labeler > Run workflow, with the pull request numbers or with nothing for every open one. Labels are only added; remove a wrong one by hand.

## Commits and pull requests

- Branch from `main`. The maintainer may point the pull request at the open release branch instead, so that it ships with the next release.
- One topic per commit and per pull request: change what the issue asks for, without renames or tidying beside it.
- Commit messages: a short summary in the imperative, sentence case, no prefix or trailing full stop, for example `Keep the ARKit and viseme face shapes by default`. Add a body when the reason is not obvious.
- Fill in the pull request template, and link the issue it fixes (`Closes #12`, one line per issue).
- A fix comes with a test that fails without it: run the new test on the old code and see it fail.
- In the pull request, list the commands you ran, and say what you could not check.
- Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for any change users would notice: at the end of the list of the section that fits (Added, Changed, Fixed), under the heading that is there. The maintainer adds the thanks and the links on merge.
- Do not add, remove or upgrade a dependency unless the issue asks for it.
- If a coding agent writes the change, [AGENTS.md](AGENTS.md) has the same rules in a short form for it. You answer for the pull request either way.

## The live check

```bash
node scripts/check-live.mjs              # the public site and the latest release
node --test scripts/check-live.test.mjs  # the check's own tests, against a local stub server
```

`.github/workflows/live-check.yml` runs it every day, and by hand from Actions > Live check > Run workflow. It requests the home page, `index.json`, the first avatar's file, its thumbnail, the clip set and each example page, and fails on anything but a 200 with the expected content type. It also fails when the site's `index.json` version is not the tag of the latest release (run the Pages workflow), or when the release lacks an archive `index.json` lists, `index.json` or `report.json`. The example pages it expects are those the live home page links to and the folders of `examples/` at the release's tag. A site that is one release behind is not a failure while the release is younger than 30 minutes or a run of the Pages workflow is queued or in progress; the summary says so. The job summary of a failed run names each failing URL. `--site`, `--repo` and `--api` point it at another site or a fork.
## Releasing

A release is the tag `v<version>` on a commit whose files all say `<version>`, and the npm package has the same version as the release. `v0.1.1` was tagged while `src/package.json` still said 0.1.0, so 0.1.1 never reached npm.

1. Set the version in `package.json`, `src/package.json` and `package-lock.json` (`npm version <version> --no-git-tag-version --workspaces --include-workspace-root` writes all three).
2. In [CHANGELOG.md](CHANGELOG.md), turn **Unreleased** into `## [<version>] - <date>`, add its link definition at the end of the file (`[<version>]: https://github.com/ch-bas/rocketbox-threejs/compare/v<previous>...v<version>`) and move the `[Unreleased]` link to `compare/v<version>...HEAD`.
3. Check the release commit:

   ```bash
   node scripts/check-release.mjs --tag v<version>
   ```

   It compares the three versions, the newest changelog heading and its link, the `[Unreleased]` link and the tag, and checks that every example pins an exact `rocketbox-threejs` version that is published on npm, the one in its lockfile. `--offline` leaves the npm lookup out. Its tests: `node --test scripts/check-release.test.mjs`.
4. Create the release and its tag with `scripts/publish-release.sh` (see the top of that file). It runs the same check among its own, in a dry run too, and creates nothing when one fails. Then publish the npm package from `src/`.

When the tag is pushed, the Release check workflow (`.github/workflows/release-check.yml`) runs the check once more on the tagged commit with the tag's own name.

A release of the avatar files alone, with no new npm package, is the exception: pass `--files-only` to `scripts/publish-release.sh` (or to `check-release.mjs`). `src/package.json` may then stay at its version, and the output records that it was not compared. The workflow on the tag does not know about the exception and will fail on such a tag; that is the record that the versions differ.

Before tagging, bring the translated READMEs up to date with `README.md`: `node scripts/check-docs.mjs --strict` must pass (without `--strict`, a translation that is behind only warns; see [The docs check](#the-docs-check)).

After `npm publish` of a new `rocketbox-threejs` version, move the three Vite examples (`examples/vite-library`, `examples/react-three-fiber` and `examples/react-avatar-table`) to it. Each pins the published version in its `package.json` and lockfile, so that it runs from a fresh clone:

```bash
for name in vite-library react-three-fiber react-avatar-table; do
  (cd examples/$name && npm install rocketbox-threejs@<version> --save-exact)
done
node --test examples/examples.test.mjs
```

Commit the three `package.json` and `package-lock.json` files. The site does not wait for this: the Pages workflow builds the examples on the repository's `src/lib/` (`--mode source`).

## Licence

By contributing you agree that your contribution is licensed under the [MIT License](LICENSE) of this repository. The avatars and animations themselves remain Microsoft's, under their own MIT licence ([LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md)).
