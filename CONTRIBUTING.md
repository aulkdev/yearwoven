# Contributing to yearwoven

## Set up

The CLI requires Node.js 20 or newer. For development, use a recent Node.js 22 LTS release like CI and the pnpm version pinned in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

## Keep private data out

- Use invented data only. Never copy real logs, export fragments, paths, identities or screenshots into fixtures, tests, issues or pull requests. Keep personal outputs outside the checkout.
- Allowlist fields at the reader. Keep prompt text out of stats and raw records out of the viewer. Keep browser processing offline, including the worker. See the [privacy model](docs/privacy.md).
- Plant recognizable fake private values in test inputs. Assert that they are absent from serialized stats where applicable, Public view models, previews and exports. Check that the intended Reveal fields still work. See [view model tests](tests/core/viewmodel.test.ts) and [export tests](tests/e2e/export.spec.ts).
- Review new files yourself. `check:private` scans tracked files and staged versions. It cannot catch everything.

## Add a source

1. Start with a synthetic case in [tests/core/sources](tests/core/sources/). Include duplicates, malformed records, missing fields, year boundaries and planted private strings.
2. Add the source ID in [types.ts](src/core/types.ts). Implement a reader in [src/core/sources](src/core/sources/) that yields `ActivityEvent` values. Use stable session keys, report coverage and count warnings without logging input. Only include prompt samples when requested.
3. Connect the reader to collection, digest and topic matching. For web exports, update format detection, [CLI imports](src/cli/imports.ts) and the [site worker](src/site/worker.ts). Test both paths with the same fixture.
4. Check per-source totals, merges, stats parsing, rankings and fallback scenes. Update the source list and privacy docs. Run the focused reader test first, then the checks below.

## Before opening a pull request

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm check:private
```

The CLI and viewer in `dist/` are committed so people can run yearwoven straight from GitHub. Rebuild them and include any resulting changes. The Pages workflow builds `dist-site/` separately. Leave that directory untracked.

## Regenerate the screenshots

Install [pngquant](https://pngquant.org/) on your PATH for PNG optimization. With Playwright Chromium installed, run the following from the repository root.

```sh
pnpm build
pnpm build:site
pnpm screenshots
```

The script opens the built viewer with [the synthetic yearbook](fixtures/yearbook.synthetic.json), downloads Public cards through **Share images** and captures the local site landing page. Check all seven images in `docs/screenshots/` before including them. Keep their combined size under 2 MB.
