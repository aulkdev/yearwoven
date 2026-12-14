<p align="center"><img src="docs/brand/yearwoven-mark.svg" alt="" width="72"></p>

# yearwoven — your AI year in review

When did you hit your stride? How often did you say thanks? Turn your Claude Code and Codex sessions into a story you can watch and share.

**The CLI runs locally.** Optional personalization shares short excerpts with your own AI.

<p>
  <img src="docs/screenshots/cover.png" width="49%" alt="2026 cover with 1,084 sessions in a ring of woven characters">
  <img src="docs/screenshots/rapidFire-1.png" width="49%" alt="Rapid fire — You hit send 1,668 times">
  <img src="docs/screenshots/title.png" width="49%" alt="Your title — The Dawn Patrol Engineer">
  <img src="docs/screenshots/summary.png" width="49%" alt="Year at a glance with active days, longest streak, top model and more">
</p>

**Paste into Claude Code or Codex** · [What your agent will do](AGENT.md)

```text
Make my 2026 AI year in review with yearwoven: follow https://github.com/aulkdev/yearwoven/blob/main/AGENT.md
```

**Paste into claude.ai or ChatGPT** · [How the mini works](MINI.md)

Web minis tell a story from your AI’s memory, with no real usage numbers.

The mini works best with memory turned on. In Claude, turn on memory and past-chat search in settings. In ChatGPT, turn on memory and reference chat history in settings. With these off, your AI will ask for a few highlights and can only use what you tell it.

```text
Make my mini 2026 AI year in review with yearwoven: follow https://github.com/aulkdev/yearwoven/blob/main/MINI.md
```

## What you get with the CLI

Watch your streaks, busiest day and [top models](docs/screenshots/topModels.png) unfold. With your AI’s help, give the year a title and see how your interests shifted across [eras](docs/screenshots/eras.png). The scenes adapt to the history you have.

Start in **Public** for broad descriptions. Switch to **Reveal** for names and specifics. Open **Share images** in Public, check the previews and download one 1080 × 1080 PNG or a ZIP of your favorites.

## Privacy in five points

- The CLI reads your logs locally. The viewer works offline.
- You can make a yearbook with stats alone.
- For personal writing, review the digest of prompt excerpts and project labels before your AI reads it.
- Public filters likely private wording. Check every image yourself.
- Keep the data files, viewer folder and viewer link private. Share only reviewed images.

[See what’s read, what’s saved and how to verify it](docs/privacy.md).

## Run it yourself

Use Node.js 20+ in a fresh private folder. With no arguments, `npx -y github:aulkdev/yearwoven` collects the previous year in January and the current year otherwise, then opens the viewer. For a specific year, run these steps.

```sh
npx -y github:aulkdev/yearwoven collect --year 2026 --out stats.json
npx -y github:aulkdev/yearwoven build --year 2026 --stats stats.json --open
```

To skip commit counting during collection, add `--no-git` to both collection and digest commands. Partial Git clones contribute commit counts only.

### Add a personal story

```sh
npx -y github:aulkdev/yearwoven digest --year 2026 --profile cli --out digest.json
```

Review and edit `digest.json`. Give your AI the reviewed digest and [writing instructions](ENRICHMENT.md). Save its JSON as `enrichment.json`.

```sh
npx -y github:aulkdev/yearwoven apply --year 2026 enrichment.json --stats stats.json --out yearbook.json
npx -y github:aulkdev/yearwoven build --year 2026 --yearbook yearbook.json --open
```

Stop the viewer with Ctrl+C. You can reopen `yearwoven-out/index.html` offline. Run `npx -y github:aulkdev/yearwoven --help` for all options.

### Multiple computers

Collect the same year on each computer. Copy each stats file once into one private folder under a distinct name. Identical stats count once. If synced histories overlap partially, a warning appears because activity totals may be inflated. Saved merges keep the contributing machine IDs.

```sh
npx -y github:aulkdev/yearwoven merge --year 2026 stats.json stats-laptop.json --out merged.json
npx -y github:aulkdev/yearwoven build --year 2026 --stats merged.json --open
```

Use `--stats merged.json` for `apply` too. You can [merge digests separately](AGENT.md#3-include-other-computers) for themes across machines. Topic counts use locally available prompts within the sessions and time bounds in your stats. Each session counts once per Public category.

### Keep more Claude Code detail next year

If you want a full year of transcripts, set `"cleanupPeriodDays": 400` in your existing `~/.claude/settings.json`. This keeps private text on disk longer. It can’t restore deleted sessions.

## FAQ

**Does this upload my data?** No. If you use an agent, it sees the reviewed digest and command summaries, including topic counts and generic reasons for dropped wording. Only use `--show-terms` yourself in a private terminal to inspect matches.

**Why only about 30 days of Claude Code detail?** [Claude Code’s default cleanup period](https://code.claude.com/docs/en/data-usage) is 30 days for CLI transcripts. History and cached totals may cover earlier months with less detail. The longest session measures a continuous stretch of events, capped at your total active time. Gaps over six hours start a new stretch. Older stats files may omit sessions longer than six hours from this comparison if the gaps can’t be verified. For history alone, only prompt times are available, so the duration is a lower bound.

**Multiple computers?** Yes. [Combine stats](#multiple-computers) without moving raw logs.

**What is “API-equivalent cost”?** An estimate in US dollars using recorded tokens and [API list prices](src/core/pricing.json). It excludes unpriced models and chats without token counts. Your subscription or actual bill can differ. In Reveal, ≈ marks projects whose cost includes a share of daily usage based on their share of that day’s project prompts from the same source. Usage without matching project prompts stays unlinked.

**What’s Public vs Reveal?** Public hides project names and uses general wording. Reveal can show projects and specific topics. Share images always opens in Public. From Reveal, choose **Include Reveal details** and confirm to save specifics. These filenames end in `-reveal.png`.

**Can I delete my data afterwards?** Yes. Stop the viewer and delete `stats.json`, `digest.json`, `enrichment.json`, `yearbook.json`, `yearwoven-out/` and any merged or transferred copies. Check `~/yearwoven/2026/` for default outputs. Close the viewer and remove unwanted downloads and AI chats separately.

**Which models and sources are supported?** Claude Code and Codex logs and related Git activity. Rankings group recognized Claude, GPT and o-series models by family. Other models can still count. Model detail depends on the source.

[Contribute to yearwoven](CONTRIBUTING.md)

Independent project. Not affiliated with or endorsed by Anthropic or OpenAI. Claude, Claude Code, Codex and ChatGPT are trademarks of their owners.

## License

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
