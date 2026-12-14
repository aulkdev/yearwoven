# What yearwoven does with your data

**Your history stays on your computer.** yearwoven has no upload step, analytics or AI API calls. Downloading the CLI with `npx` takes a network connection. Processing your files works locally.

You can stop at a stats-only story. For personal writing, you choose whether to give your own AI a **digest**. That sends excerpts to the AI service under its own data policies, including when a coding agent reads the file for you. Review it first. Keep raw logs out of chat.

The [mini](../MINI.md) is a separate story written in your existing AI chat. Your AI can use memory or past chats under its own data policies. Review the draft before sharing. The standalone HTML needs no network and has no Public or Reveal filters.

## What gets read

The [source readers](../src/core/sources/) parse local files and select fields for counting and sampling. Other fields can pass through the parser in memory. yearwoven doesn’t copy entire records into stats.

| Source | Fields used |
| --- | --- |
| Claude Code | Under `~/.claude/`, project transcripts (`projects/**/*.jsonl`) supply session, message and tool IDs, times, working directories, roles, prompt text, interrupts, tool names, models and token usage including cache reads and writes. `history.jsonl` supplies project, time, session and prompt display text for sessions with no transcript prompt that year. `stats-cache.json` can fill gaps with daily activity and model usage. `settings.json` supplies `cleanupPeriodDays` for the retention tip. |
| [Codex](../src/core/sources/codex.ts) | Reads `~/.codex/sessions/YYYY/**/*.jsonl` for the selected year and checks older files for sessions that continued into it. Uses record timestamps and the model from `turn_context`. From `session_meta` it hashes the session ID and reads the working directory, originator, source and presence of subagent markers. From `event_msg` it reads turn triggers and IDs, review and abort events, user text (`user_message.message` or text parts of completed `UserMessage` items), and cumulative input, cached input and output token counts. From `response_item` it counts function and custom tool names and web and tool searches. |
| Git | For directories found in logs, the CLI resolves repository roots and checks local branches and detached worktree HEADs for non-merge commits by the global or repository Git email or `--git-email` addresses. It uses commit IDs, author times and added/deleted line counts. File names from Git’s line counts are discarded. Git transports and lazy fetches are disabled. Partial clones contribute commit counts only. Add `--no-git` to both `collect` and `digest` to skip repository discovery and counting. Local Git identity checks still run for redaction. |

The CLI accepts alternate log roots via `--claude-dir` and `--codex-dir`. Coding prompts are scanned locally for phrase counts. Topic matching uses local user prompts. Tool arguments, tool results and assistant replies are excluded from the digest.

## What gets written

Use a private working folder. The [manual commands](../README.md#run-it-yourself) name files explicitly with `--out`. Otherwise CLI data defaults to `~/yearwoven/<year>/`, with the exceptions below.

| File | Contents and location |
| --- | --- |
| `stats.json` | `collect` defaults to `stats.<machine>.json`, where the machine ID is eight hex characters from a hostname hash. A stats merge defaults to `stats.json`. Includes coverage, time zone, timestamps, activity and phrase counts, session keys, durations, model and tool names, token totals, daily unlinked usage by source and model, daily prompt counts by source and project, project labels, short commit hashes, line counts and warnings. Merges retain the contributing machine IDs. Stats are replaced with mode `0600` on POSIX. |
| `digest.json` | `digest` and digest merges write an owner-only file (`0600` on POSIX). Includes year, months, sources, transcript date ranges by source, nonzero transcript stat keys, stat availability, sampled prompt first lines, and possibly project labels with more samples. Excerpts are capped at 120 characters each. The file is capped at 200,000 bytes. |
| `enrichment.json` | You or your AI save the reply where you choose. It can contain private topics, match keywords, eras, a title and wording for both views. The CLI doesn’t set its permissions. |
| `yearbook.json` | `apply` writes derived stats and checked enrichment, including private details, beside the first stats file by default (`0600` on POSIX). Terminal summaries show field paths, reasons and numeric topic counts. Only use `--show-terms` yourself in a private terminal to see matched terms. |
| `yearwoven-out/index.html` | `build` writes a self-contained viewer under the current directory or in the folder named by `--out`. On POSIX, `build` sets new directories and directories named `yearwoven-out` to `0700`. Other existing directories keep their permissions. The HTML is always written with mode `0600`. By default it embeds the full yearbook, including Reveal data, even when opened in Public. `build --public` embeds only the Public story. Add `--no-cost` to omit prices and the pricing date. |
| Downloads | The browser saves selected PNGs or a ZIP where you choose. |

Project labels usually come from the repository or working directory’s last component. Stats omit full working paths and prompt bodies. Labels, custom tool names, hashed session identifiers and commit prefixes can still identify your work.

`build --open` serves the output folder on `127.0.0.1` by default. Keep other private files outside that folder. With `--host 0.0.0.0` anyone who can reach the port can read the private viewer. Stop the server when finished.

Topic counting uses only local prompts in collected sessions within their recorded time bounds. Each session counts once per Public category. Identical inputs count once, but partial overlaps can inflate activity totals. The viewer warns about overlapping sessions. Growth requires two disjoint 90-day coding transcript windows with observed human sessions in both. When time zones differ, Growth uses UTC for session dates. Daily counts keep each machine’s local dates.

## What the filters can miss

The [digest scrubber](../src/core/scrub.ts) looks for common keys and tokens, emails, URLs, paths, phone numbers and IP addresses. The CLI also checks the local username and configured Git name and email. Project labels that change during scrubbing are omitted from both sample collections, including during digest merges. Other labels can appear verbatim.

**Scrubbing is heuristic.** Long letters-only tokens, tokens containing slashes, keys with prefixes like `x_sk-` and obfuscated emails can slip through. A few ordinary words can identify a person or client. Check all samples and labels, including the per-project section, before sharing.

## Public and Reveal

**Public** starts with generic project descriptions, model families and broad categories. The [public guard](../src/core/public-guard.ts) checks generated wording for known project and topic labels, selected sensitive terms, addresses, keys, links, path separators and tool identifiers. Validation and the viewer can drop unsafe copy or substitute a generic line. Full project names are checked even for compounds made of ordinary words. Distinctive component words of four or more characters and uncommon topic keywords also trigger checks. The guard can miss unfamiliar names, paraphrases and sensitive context.

**Reveal** can show actual project labels, model names and specific topics. **Hide items…** changes what you see. It doesn’t erase the underlying data. Both views can show dates, activity patterns and estimated cost. Turn off **Show cost** if you prefer.

For hosting, use `yearwoven build --public --out site`. The page leaves out Reveal data and controls. When custom Public wording can appear, the CLI needs Git to check it against the local username and current Git identity, including distinctive name parts and email handles. Stats-only stories need no Git for this step. **Share images** stays in Public. Review `site/index.html` before publishing just that file. Dates, activity patterns and estimated cost can still identify you. Turning off **Show cost** only hides the estimate on screen. Use `yearwoven build --public --no-cost --out site` to leave prices, the pricing date and the switch out of the file. It also replaces custom wording that mentions a common currency or the pricing date, even harmless text such as `$HOME`. The AI never sees your cost or pricing date, so this is a backstop for wording you edit by hand. Token counts remain visible.

[Saving PNGs](../src/viewer/export.ts) draws the selected view from the card’s allowed fields and strips ancillary metadata. The picker starts in Public every time. In Reveal you must check **Include Reveal details** and confirm to save specifics. Those PNGs end in `-reveal.png`. **Check the mode and every preview.** Anything visible can travel with the image.

## Verify the viewer

Open your local `yearwoven-out/index.html` in a browser and inspect the [page policy](../src/viewer/index.html). The viewer’s Content Security Policy (CSP) blocks outgoing connections with `connect-src 'none'` and disallows external resource loads. Scripts and styles are inline, fonts are embedded and images use data or blob URLs. After loading, clear the Network tab in developer tools. Play the story and preview images. Expect no outgoing requests. Try the same steps offline.

Close the viewer and separately clear any copied text, downloads, transferred files, CLI outputs and chat history you no longer want. Deleting yearwoven files leaves the original service history and local coding logs alone.
