# What yearwoven does with your data

**Your history stays on your computer.** yearwoven has no upload step, analytics or AI API calls. Loading the [site](https://aulkdev.github.io/yearwoven/) or downloading the CLI with `npx` takes a network connection. Processing your files works locally.

You can stop at a stats-only story. For personal writing, you choose whether to give your own AI a **digest**. That sends excerpts to the AI service under its own data policies, including when a coding agent reads the file for you. Review it first. Keep raw logs, export ZIPs and download links out of chat.

## What gets read

The [source readers](../src/core/sources/) parse local files and select fields for counting and sampling. Other fields can pass through the parser in memory. yearwoven doesn’t copy entire records into stats.

| Source | Fields used |
| --- | --- |
| Claude Code | Under `~/.claude/`, project transcripts (`projects/**/*.jsonl`) supply session, message and tool IDs, times, working directories, roles, prompt text, interrupts, tool names, models and token usage including cache reads and writes. `history.jsonl` supplies project, time, session and prompt display text for missing sessions. `stats-cache.json` can fill gaps with daily activity and model usage. `settings.json` supplies `cleanupPeriodDays` for the retention tip. |
| Codex | Session JSONL under `~/.codex/sessions/` supplies timestamps, session and turn metadata, working directories, user text, model, token totals, tool names and aborted turns. Session and review flags help distinguish user prompts from injected context. |
| Git | For directories found in logs, the CLI resolves repository roots and checks local branches for non-merge commits by the global or repository Git email or `--git-email` addresses. It uses commit IDs, author times and added/deleted line counts. File names from Git’s line counts are discarded. Git transports and lazy fetches are disabled. Partial clones contribute commit counts only. Add `--no-git` to both `collect` and `digest` to skip repository discovery and counting. Local Git identity checks still run for redaction. |
| claude.ai | From the export’s `conversations.json`, conversation and message IDs, sender and creation time. For personalization, the conversation name and first line of human text or a text block. |
| ChatGPT | Conversation and message IDs, creation times, roles, content types, visibility flags and assistant model slug when present. Includes branches, skipping hidden messages and custom instructions. For personalization, the title and first line from user text parts. |

The CLI accepts alternate log roots via `--claude-dir` and `--codex-dir`. Both web readers accept ZIPs or a standalone `conversations.json`. They ignore attachments and assistant prose. Coding prompts are scanned locally for phrase counts. Topic matching uses local user prompts and web first lines and titles. Tool arguments, tool results and assistant replies are excluded from the digest.

## What gets written

Use a private working folder. The [manual commands](../README.md#run-it-yourself) name files explicitly with `--out`. Otherwise CLI data defaults to `~/yearwoven/<year>/`, with the exceptions below.

| File | Contents and location |
| --- | --- |
| `stats.json` | `collect` defaults to `stats.<machine>.json`, where the machine ID is eight hex characters from a hostname hash. A stats merge defaults to `stats.json`. Includes coverage, time zone, timestamps, activity and phrase counts, session keys, durations, model and tool names, token totals, project labels, short commit hashes, line counts and warnings. Merges retain the contributing machine IDs. Stats are replaced with mode `0600` on POSIX. |
| `digest.json` | `digest` and digest merges write an owner-only file (`0600` on POSIX). Includes year, months, sources, stat keys and availability, sampled titles or prompt first lines, and possibly project labels with more samples. Excerpts are capped at 120 characters each. The CLI profile allows 200,000 bytes and the web profile 30,000. |
| `enrichment.json` | You or your AI save the reply where you choose. It can contain private topics, match keywords, eras, a title and wording for both views. The CLI doesn’t set its permissions. |
| `yearbook.json` | `apply` writes derived stats and checked enrichment, including private details, beside the first stats file by default (`0600` on POSIX). Terminal summaries show field paths, reasons and numeric topic counts. Only use `--show-terms` yourself in a private terminal to see matched terms. |
| `yearwoven-out/index.html` | `build` writes a self-contained viewer under the current directory or in the folder named by `--out`. On POSIX the output directory is set to `0700` and the HTML to `0600` even on rebuild. It embeds the yearbook, including Reveal data, even when opened in Public. |
| Downloads | The browser saves selected PNGs or a ZIP where you choose. The site can also download the personalization prompt and digest as text. |

Project labels usually come from the repository or working directory’s last component. Stats omit full working paths and prompt bodies. Labels, custom tool names, hashed session identifiers and commit prefixes can still identify your work. Web message keys are salted per run and discarded when saving stats.

`build --open` serves the output folder on `127.0.0.1` by default. Keep other private files outside that folder. With `--host 0.0.0.0` anyone who can reach the port can read the private viewer. Stop the server when finished.

Topic counting uses only local prompts in collected sessions within their recorded time bounds. Each session counts once per Public category. Identical inputs count once, but partial overlaps can inflate activity totals. The viewer warns about overlapping sessions. Growth requires two disjoint 90-day coding transcript windows with observed human sessions in both.

## What the filters can miss

The [digest scrubber](../src/core/scrub.ts) looks for common keys and tokens, emails, URLs, paths, phone numbers and IP addresses. The CLI also checks the local username and configured Git name and email. Project labels that change during scrubbing are omitted from both sample collections, including during digest merges. Other labels can appear verbatim.

**Scrubbing is heuristic.** Long letters-only tokens, tokens containing slashes, keys with prefixes like `x_sk-` and obfuscated emails can slip through. A few ordinary words can identify a person or client. Check all samples and labels, including the per-project section, before sharing. In the browser, open **Review what gets shared** to edit or remove excerpts.

## Public and Reveal

**Public** starts with generic project descriptions, model families and broad categories. The [public guard](../src/core/public-guard.ts) checks generated wording for known project and topic labels, selected sensitive terms, addresses, keys, links, path separators and tool identifiers. Validation and the viewer can drop unsafe copy or substitute a generic line. Full project names are checked even for compounds made of ordinary words. Distinctive component words of four or more characters and uncommon topic keywords also trigger checks. The guard can miss unfamiliar names, paraphrases and sensitive context.

**Reveal** can show actual project labels, model names and specific topics. **Hide items…** changes what you see. It doesn’t erase the underlying data. Both views can show dates, activity patterns and estimated cost. Turn off **Show cost** if you prefer.

[PNG export](../src/viewer/export.ts) draws the selected view from the card’s allowed fields and strips ancillary metadata. The picker starts in Public every time. In Reveal you must check **Include Reveal details** and confirm to save specifics. Those PNGs end in `-reveal.png`. **Check the mode and every preview.** Anything visible can travel with the image.

## Verify the browser version

1. Open the [site](https://aulkdev.github.io/yearwoven/) and inspect the [page policy](../src/site/index.html) in developer tools. The Content Security Policy includes `connect-src 'none'` and `worker-src 'self' blob:`. The [parser](../src/site/worker.ts) runs in a bundled blob worker that inherits the page policy. It doesn’t fetch a parser or send your data to a server.
2. After the page and fonts load, clear the **Network** tab. Drop an export, watch the story and preview images. Expect no outgoing requests from these actions. You can also set Network to **Offline** before dropping the file. Keep the loaded tab open.
3. Check **Application → Storage**. The site doesn’t persist your history in cookies, local storage, session storage or IndexedDB. The worker keeps prompt first lines and titles for the selected year in memory for personalization. The site also accepts stats files or a single yearbook. A yearbook contains no prompt excerpts. The editor limits each excerpt to 120 Unicode characters and the serialized digest to 30,000 UTF-8 bytes.

Choose **Start over** or close the tab to discard the session. Separately clear any copied text, downloads, transferred files, CLI outputs and chat history you no longer want. Deleting yearwoven files leaves the original service history and local coding logs alone.
