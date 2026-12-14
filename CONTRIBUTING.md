# Contributing to yearwoven

## Set up

The CLI requires Node.js 20 or newer. For development, use a recent Node.js 22 LTS release like CI and the pnpm version pinned in [package.json](package.json).

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
```

## Keep private data out

- Use invented data only. Never copy real logs, paths, identities or screenshots into fixtures, tests, issues or pull requests. Keep personal outputs outside the checkout.
- Allowlist fields at the reader. Keep prompt text out of stats and raw records out of the viewer. Keep browser processing offline. See the [privacy model](docs/privacy.md).
- Plant recognizable fake private values in test inputs. Assert that they are absent from serialized stats where applicable, Public view models, previews and exports. Check that the intended Reveal fields still work. See [view model tests](tests/core/viewmodel.test.ts) and [export tests](tests/e2e/export.spec.ts).
- Review new files yourself. `check:private` scans tracked file names, working copies and staged versions. Without a local term list it checks only generic patterns. It cannot catch everything.

## Add a source

1. Start with a synthetic case in [tests/core/sources](tests/core/sources/). Include duplicates, malformed records, missing fields, year boundaries and planted private strings.
2. Add the source ID in [types.ts](src/core/types.ts). Implement a reader in [src/core/sources](src/core/sources/) that yields `ActivityEvent` values. Use stable session keys, report coverage and count warnings without logging input. Only include prompt samples when requested.
3. Connect the reader to collection, digest and topic matching.
4. Check per-source totals, merges, stats parsing, rankings and fallback scenes. Update the source list and privacy docs. Run the focused reader test first, then the checks below.

## Before opening a pull request

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm check:private
```

The CLI and viewer in `dist/` are committed so people can run yearwoven straight from GitHub. Rebuild them and include any resulting changes.

## Manual checks before release

- [ ] Open a filled mini in ChatGPT’s native HTML preview and play through to **Save as PNG**.
- [ ] In a Claude artifact, **Save as PNG** shows the save dialog (artifacts block downloads; native saving needs a documented API first).
- [ ] On a physical touch device with normal motion (Reduce Motion off): on the cover, wait four seconds for the controls to fade, then tap to bring them back; on the summary, tap the story area and check for a ripple.

Keep `mini/mini.html` at or below 24,576 bytes because plain chats have to retype the template. Check with `wc -c mini/mini.html`.

## Regenerate the screenshots

[pngquant](https://pngquant.org/) is optional. The script uses it for 1080 × 1080 PNGs when available on your PATH. Otherwise it saves 540 × 540 full-color PNGs. With Playwright Chromium installed, run the following from the repository root.

```sh
pnpm build
pnpm screenshots
```

The script opens the built viewer with [the synthetic yearbook](fixtures/yearbook.synthetic.json) and downloads Public cards through **Share images**. It adds the woven mark beside each footer. Check all six images in `docs/screenshots/` before including them. Keep their combined size at or below 3 MB.
