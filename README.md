<div align="center">

<img src="docs/brand/yearwoven-mark.svg" alt="" width="96">

# yearwoven

**Your AI year in review, woven from your own coding sessions.**

Turn your Claude Code and Codex history into an animated story you can watch, personalize and share. Built locally, from your own logs.

[![CI](https://github.com/aulkdev/yearwoven/actions/workflows/ci.yml/badge.svg)](https://github.com/aulkdev/yearwoven/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-%E2%89%A520-brightgreen.svg)](package.json)

[Quick start](#quick-start) · [Features](#features) · [Privacy](#privacy) · [CLI guide](#cli-guide) · [FAQ](#faq) · [Contributing](CONTRIBUTING.md)

</div>

<p align="center">
  <img src="docs/screenshots/cover.png" width="49%" alt="2026 cover with 1,084 sessions in a ring of woven characters">
  <img src="docs/screenshots/rapidFire-1.png" width="49%" alt="Rapid fire — You hit send 1,668 times">
  <img src="docs/screenshots/title.png" width="49%" alt="Your title — The Dawn Patrol Engineer">
  <img src="docs/screenshots/summary.png" width="49%" alt="Year at a glance with active days, longest streak, top model and more">
</p>

<p align="center"><sub>Screenshots show a synthetic sample year.</sub></p>

## Quick start

Pick the path that matches where you work with AI.

### In Claude Code or Codex

Paste this into a session. Your agent collects your stats locally, explains each step and opens the viewer. [See exactly what it will do](AGENT.md).

```text
Make my 2026 AI year in review with yearwoven: follow https://github.com/aulkdev/yearwoven/blob/main/AGENT.md
```

### In claude.ai or ChatGPT

Paste this into a chat for a **mini**: a short animated story built from your AI’s memory, with no real usage numbers. [How the mini works](MINI.md).

```text
Make my mini 2026 AI year in review with yearwoven: follow https://github.com/aulkdev/yearwoven/blob/main/MINI.md
```

> [!TIP]
> The mini works best with memory on. In Claude, turn on memory and past-chat search in settings. In ChatGPT, turn on memory and reference chat history in settings. With these off, your AI asks for a few highlights and can only use what you tell it.

### From your terminal

Requires Node.js 20+. Run it in a fresh private folder:

```sh
npx -y github:aulkdev/yearwoven collect --year 2026 --out stats.json
npx -y github:aulkdev/yearwoven build --year 2026 --stats stats.json --open
```

Without arguments, `npx -y github:aulkdev/yearwoven` collects the previous year in January and the current year otherwise, then opens the viewer. The [CLI guide](#cli-guide) covers a personal story and several computers.

## Features

- **An animated story, not a dashboard.** Streaks, your busiest day, your longest session, [top models](docs/screenshots/topModels.png) and more unfold scene by scene, adapted to the history you have.
- **A personal title and eras.** With your AI’s help, give the year a title and see how your interests shifted across [eras](docs/screenshots/eras.png).
- **Public and Reveal views.** Public uses broad descriptions and filters likely private wording. Reveal shows project names and specifics.
- **Share images.** Preview and download a 1080 × 1080 PNG or a ZIP of your favorites, generated in Public by default.
- **Several computers, one year.** Merge stats from each machine without moving raw logs. Identical histories count once.
- **An offline viewer.** One local page that is blocked from making network requests. Reopen it any time.
- **Claude Code, Codex and Git.** Reads both agents’ local logs plus related commit activity.

## Privacy

- **Local by default.** The CLI reads your logs on your machine. The viewer works offline.
- **Stats alone are enough.** You can make a yearbook without sharing any writing.
- **You review before your AI reads.** Personalization uses a digest of short prompt excerpts and project labels that you check and edit first.
- **Public filters likely private wording,** but check every image yourself before sharing.
- **Keep data files and the default viewer private.** Share reviewed images or [build a Public page](#more-options).

Read [what’s read, what’s saved and how to verify it](docs/privacy.md).

## How it works

```text
collect ─► stats.json ─┬─────────────────────────────────► build ─► viewer
                       │                                     ▲
                       └─► digest ─► your AI ─► apply ───────┘
                          (you review) (title, eras)
```

1. **collect** reads one year of Claude Code, Codex and Git activity into `stats.json`.
2. **digest** *(optional)* writes short, scrubbed excerpts for you to review.
3. Your AI turns the reviewed digest into `enrichment.json` using the [writing instructions](ENRICHMENT.md).
4. **apply** checks that writing and combines it with your stats into `yearbook.json`.
5. **build** creates the offline viewer and opens it.

## CLI guide

### Add a personal story

```sh
npx -y github:aulkdev/yearwoven digest --year 2026 --profile cli --out digest.json
```

Review and edit `digest.json`. Give your AI the reviewed digest and the [writing instructions](ENRICHMENT.md), then save its JSON as `enrichment.json`.

```sh
npx -y github:aulkdev/yearwoven apply --year 2026 enrichment.json --stats stats.json --out yearbook.json
npx -y github:aulkdev/yearwoven build --year 2026 --yearbook yearbook.json --open
```

Stop the viewer with Ctrl+C. You can reopen `yearwoven-out/index.html` offline.

### Multiple computers

Collect the same year on each computer. Copy each stats file once into one private folder under a distinct name.

```sh
npx -y github:aulkdev/yearwoven merge --year 2026 stats.json stats-laptop.json --out merged.json
npx -y github:aulkdev/yearwoven build --year 2026 --stats merged.json --open
```

Identical stats count once. If synced histories overlap partially, a warning appears because activity totals may be inflated. Saved merges keep the contributing machine IDs. Use `--stats merged.json` for `apply` too.

You can [merge digests separately](AGENT.md#3-include-other-computers) for themes across machines. Topic counts use locally available prompts within the sessions and time bounds in your stats. Each session counts once per Public category.

### More options

- **Host your page.** Run `npx -y github:aulkdev/yearwoven build --stats stats.json --public --out site`. Add `--no-cost` to omit prices and the **Show cost** switch. Hosting a yearbook with custom Public wording requires Git for identity checks. Review `site/index.html` before publishing it on GitHub Pages or GitLab Pages. Without `--public`, the page includes Reveal data.
- **Skip commit counting:** add `--no-git` to both the collect and digest commands. Partial Git clones contribute commit counts only.
- **Keep more Claude Code detail next year:** for a full year of transcripts, set `"cleanupPeriodDays": 400` in your existing `~/.claude/settings.json`. This keeps private text on disk longer. It can’t restore deleted sessions.
- **Everything else:** run `npx -y github:aulkdev/yearwoven --help`.

## FAQ

<details>
<summary><b>Does this upload my data?</b></summary>

No. If you use an agent, it sees the reviewed digest and command summaries, including topic counts and generic reasons for dropped wording. Only use `--show-terms` yourself in a private terminal to inspect matches.
</details>

<details>
<summary><b>Why only about 30 days of Claude Code detail?</b></summary>

[Claude Code’s default cleanup period](https://code.claude.com/docs/en/data-usage) is 30 days for CLI transcripts. History and cached totals may cover earlier months with less detail.

The longest session measures a continuous stretch of events, capped at your total active time. Gaps over six hours start a new stretch. Older stats files may omit sessions longer than six hours from this comparison if the gaps can’t be verified. For history alone, only prompt times are available, so the duration is a lower bound.
</details>

<details>
<summary><b>What is “API-equivalent cost”?</b></summary>

An estimate in US dollars using recorded tokens and [API list prices](src/core/pricing.json). It excludes unpriced models and chats without token counts. Your subscription or actual bill can differ.

In Reveal, ≈ marks projects whose cost includes a share of daily usage based on their share of that day’s project prompts from the same source. Usage without matching project prompts stays unlinked.
</details>

<details>
<summary><b>What’s the difference between Public and Reveal?</b></summary>

Public hides project names and uses general wording. Reveal can show projects and specific topics. Share images always opens in Public. From Reveal, choose **Include Reveal details** and confirm to save specifics. These filenames end in `-reveal.png`.
</details>

<details>
<summary><b>Which models and sources are supported?</b></summary>

Claude Code and Codex logs and related Git activity. Rankings group recognized Claude, GPT and o-series models by family. Other models can still count. Model detail depends on the source.
</details>

<details>
<summary><b>Can I delete my data afterwards?</b></summary>

Yes. Stop the viewer and delete `stats.json`, `digest.json`, `enrichment.json`, `yearbook.json`, `yearwoven-out/` and any merged or transferred copies. Check `~/yearwoven/2026/` for default outputs. Close the viewer and remove unwanted downloads and AI chats separately.
</details>

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers setup, keeping private data out, adding a source and the checks to run before a pull request.

## License

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

<sub>Independent project. Not affiliated with or endorsed by Anthropic or OpenAI. Claude, Claude Code, Codex and ChatGPT are trademarks of their owners.</sub>
