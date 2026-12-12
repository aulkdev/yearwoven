#!/usr/bin/env node

// src/cli/digest.ts
import { execFile as execFile2 } from "node:child_process";
import { mkdir as mkdir2, open } from "node:fs/promises";
import { homedir as homedir5, userInfo } from "node:os";
import { dirname as dirname5, join as join4 } from "node:path";
import { promisify as promisify2 } from "node:util";

// src/core/scrub.ts
var marker = "\xABredacted\xBB";
var normalize = (text) => text.normalize("NFKC").replace(new RegExp("\\p{Cf}", "gu"), "");
var pathStart = /(?:(?<!\w)[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/:.])\/(?=(?:home|Users|etc|var|tmp|opt|mnt)\b|[^\s/<>"']+\/[^\s<>"']))/;
var ipv6 = /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi;
var phone = /(\b\d{4}-\d{2}-\d{2}(?=\s+\d{1,2}:\d{2}))|\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/g;
var longToken = /[\w+/-]{32,}={0,2}/g;
var assignment = /((?<![\w-])(?=[\w-]*(?:pass|pwd|token|secret|api[_ -]?key|private[_-]?key|access[_-]?key))[\w-]+(?: key)?["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\\r\n]){4,}"?|'(?:\\.|[^'\\\r\n]){4,}'?|(?!["'])[^\s,;]{4,})/gi;
function looksLikeAddress(value) {
  const address = value.split("%", 1)[0];
  const groups = address.split(":").filter(Boolean);
  if (groups.length >= 4) return true;
  if (address.includes("::") && (groups.length === 1 || groups.some((g) => g.length >= 4))) return true;
  return groups.some((g) => g.length > 1) && groups.filter((g) => /[a-f]/i.test(g)).length >= 2;
}
function looksLikeToken(value) {
  if (/^[\da-f]{32,}$/i.test(value)) return true;
  if (value.includes("/")) return /[+=]/.test(value);
  return /[a-z]/i.test(value) && /[\d+=]/.test(value);
}
var patterns = [
  /-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/gi,
  /(?:[a-z][\w+.-]{0,30}:\/\/|www\.)[^\s<>"']+/gi,
  /(?<![\w.-])[\w.-]+\.(?:com|net|org|io|dev|ai|co|app|me|info|biz|xyz)\b(?:\/[^\s<>"']*)?/gi,
  /(?<![\p{L}\p{N}_.%+-])[\p{L}\p{N}_.%+-]+@[\p{L}\p{N}_.-]+/gu,
  new RegExp(pathStart.source + /[^\s<>"']+/.source, "gi"),
  new RegExp(/(["'])/.source + pathStart.source + String.raw`[^"'\r\n]*\1`, "gi"),
  /eyJ[\w-]*\.[\w-]+\.[\w-]+/g,
  /(?<![\p{L}\p{N}_])(?:(?:sk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[a-z]-|AIza|bearer\s+)[\w.+/=-]+|AKIA[0-9A-Z]{16})/giu,
  ipv6,
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  phone,
  longToken,
  assignment
];
function identityPattern({ redact = [] } = {}, flags = "giu") {
  const terms = redact.map(normalize).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!terms.length) return;
  const literals = terms.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return new RegExp("(?<![\\p{L}\\p{N}_])(?:" + literals + ")(?![\\p{L}\\p{N}_])", flags);
}
function createIdentityMatcher(options2) {
  const pattern = identityPattern(options2, "iu");
  return (label) => pattern?.test(normalize(label)) ?? false;
}
function createScrubber(options2) {
  const identity = identityPattern(options2);
  const checks = identity ? [...patterns, identity] : patterns;
  return (raw) => {
    const text = normalize(raw);
    const ranges = [];
    for (const pattern of checks) {
      let match;
      while (match = pattern.exec(text)) {
        if (pattern === phone && match[1]) continue;
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue;
        if (pattern === longToken && !looksLikeToken(match[0])) continue;
        const start = match.index + (pattern === assignment ? match[1].length : 0);
        ranges.push({ start, end: match.index + match[0].length });
      }
    }
    let result = "", offset = 0;
    for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
      if (start >= offset) result += text.slice(offset, start) + marker;
      offset = Math.max(offset, end);
    }
    return result + text.slice(offset);
  };
}

// src/core/phrases.ts
var patterns2 = {
  thanks: /\b(?:thanks|thank\s+you|ty)\b/gi,
  please: /\b(?:please|pls)\b/gi,
  sorry: /\bsorry\b/gi,
  wait: /\bwait\b/gi,
  perfect: /\bperfect\b/gi,
  wtf: /\bwtf\b/gi,
  lgtm: /\blgtm\b/gi,
  again: /\bagain\b/gi
};
var phraseKeys = Object.keys(patterns2);
function countPhrases(text) {
  const prose = text.split("```").filter((_, i) => i % 2 === 0).join(" ");
  const hits = {};
  for (const key of phraseKeys) {
    const count3 = prose.match(patterns2[key])?.length;
    if (count3) hits[key] = count3;
  }
  return hits;
}

// src/core/stat-values.ts
var basic = {
  prompts: (s) => s.prompts,
  sessions: (s) => s.sessions,
  activeDays: (s) => s.activeDays,
  "longestStreak.days": (s) => s.longestStreak.days,
  longestStreak: (s) => s.longestStreak.days,
  "biggestDay.prompts": (s) => s.biggestDay.prompts,
  biggestDay: (s) => s.biggestDay.prompts,
  commits: (s) => s.commits.count,
  "commits.count": (s) => s.commits.count,
  "tokens.total": (s) => s.tokens.total
};
for (const key of phraseKeys) basic[key] = basic["phrases." + key] = (s) => s.phrases[key];
var transcript = {
  interrupts: (s) => s.interrupts,
  tools: (s) => s.toolCalls,
  toolCalls: (s) => s.toolCalls,
  activeHours: (s) => s.activeHours,
  "longestSession.minutes": (s) => s.longestSession.minutes
};
var all = { ...basic, ...transcript };
var statKeys = Object.keys(all);

// src/core/digest.ts
var DIGEST_LIMIT = { cli: 2e5, web: 3e4 };
var encoder = new TextEncoder();
var bytes = (value) => encoder.encode(JSON.stringify(value)).length;
function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function compareSamples(a, b) {
  return compare(a.text, b.text) || a.month - b.month || compare(a.source, b.source) || compare(a.project ?? "", b.project ?? "");
}
function sampler(seed, options2) {
  const clean = createScrubber(options2);
  const privateLabel = createIdentityMatcher(options2);
  const months = Array.from({ length: 12 }, () => ({ unique: /* @__PURE__ */ new Map(), count: 0 }));
  const projects = /* @__PURE__ */ new Map();
  function excerpt(raw) {
    const line = raw.split(/[\r\n\u2028\u2029]/, 1)[0].trim();
    if ([...line].length < 12) return "";
    const text = [...clean(line)].slice(0, 120).join("").replace(/«[^»]*$/, "").trim();
    return [...text].length >= 12 ? text : "";
  }
  function addProject(label, text) {
    if (!projects.has(label)) projects.set(label, /* @__PURE__ */ new Set());
    projects.get(label).add(text);
  }
  function add(month, source3, raw, label) {
    const text = excerpt(raw);
    if (!text) return;
    const project2 = label && !privateLabel(label) ? label : void 0;
    const group = months[month - 1];
    group.count++;
    if (project2) addProject(project2, text);
    const sample = { month, source: source3, ...project2 && { project: project2 }, text };
    const previous = group.unique.get(text);
    if (!previous || compareSamples(sample, previous) < 0) group.unique.set(text, sample);
  }
  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i + 1));
      const item = items[i];
      items[i] = items[j];
      items[j] = item;
    }
    return items;
  }
  function finish(year, profile) {
    const digest2 = {
      kind: "yearwoven.digest",
      schemaVersion: 1,
      year,
      profile,
      samples: [],
      projects: [],
      statKeys: [...statKeys]
    };
    let remaining = DIGEST_LIMIT[profile] - bytes(digest2) - 1;
    let budget = remaining * 0.2;
    for (const [label, texts] of shuffle([...projects].sort(([a], [b]) => compare(a, b)))) {
      const project2 = { label, samples: shuffle([...texts].sort()).slice(0, 8) };
      while (project2.samples.length && bytes(project2) + 1 > budget) project2.samples.pop();
      if (!project2.samples.length) continue;
      const size = bytes(project2) + 1;
      digest2.projects.push(project2);
      budget -= size;
      remaining -= size;
    }
    const attributed = /* @__PURE__ */ new Set();
    const groups = months.map(({ unique, count: count3 }) => {
      const pool = [], alternatives = [];
      for (const sample of shuffle([...unique.values()].sort(compareSamples))) {
        if (attributed.has(sample.text)) alternatives.push(sample);
        else pool.push(sample);
        attributed.add(sample.text);
      }
      return { pool, alternatives, count: count3, taken: 0 };
    });
    const reserved = /* @__PURE__ */ new Map();
    function reserve(index, visited) {
      if (visited.has(index)) return false;
      visited.add(index);
      const { pool, alternatives } = groups[index];
      for (const sample of pool.concat(alternatives)) {
        const owner = reserved.get(sample.text);
        if (!owner || reserve(owner.month - 1, visited)) {
          reserved.set(sample.text, sample);
          return true;
        }
      }
      return false;
    }
    groups.forEach((_, i) => reserve(i, /* @__PURE__ */ new Set()));
    const seen = /* @__PURE__ */ new Set();
    function take(sample) {
      if (seen.has(sample.text)) return;
      const size = bytes(sample) + 1;
      if (size > remaining) return;
      seen.add(sample.text);
      digest2.samples.push(sample);
      groups[sample.month - 1].taken++;
      remaining -= size;
    }
    for (const sample of reserved.values()) take(sample);
    const minimum = bytes({ month: 1, source: "codex", text: " ".repeat(12) });
    while (remaining >= minimum) {
      const group = groups.filter((m) => m.pool.length).sort((a, b) => a.taken / a.count - b.taken / b.count)[0];
      if (!group) break;
      take(group.pool.pop());
    }
    return digest2;
  }
  function project(label, raw) {
    const text = excerpt(raw);
    if (text && !privateLabel(label)) addProject(label, text);
  }
  return { add, finish, project };
}
async function buildDigest(events, profile, seed, options2 = {}) {
  const samples = sampler(seed, options2);
  let year = options2.year;
  for await (const event of events) {
    const date = new Date(event.ts);
    year ??= date.getFullYear();
    if (event.kind === "prompt" && event.text && date.getFullYear() === year)
      samples.add(date.getMonth() + 1, event.source, event.text, event.project);
  }
  return samples.finish(year ?? (/* @__PURE__ */ new Date()).getFullYear(), profile);
}
function mergeDigests(files) {
  const year = files[0].year;
  const samples = sampler(year);
  for (const file of files) {
    if (file.year !== year) throw new Error("Cannot merge different years");
    for (const s of file.samples) samples.add(s.month, s.source, s.text, s.project);
    for (const p of file.projects) for (const text of p.samples) samples.project(p.label, text);
  }
  return samples.finish(year, files.some((f) => f.profile === "web") ? "web" : "cli");
}

// src/core/sources/claude-code.ts
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

// src/core/project-label.ts
import { resolve, win32 } from "node:path";
function projectLabel(cwd, home, seen) {
  const path = resolve(cwd);
  const known = seen.get(path);
  if (known) return known;
  const base = path === resolve(home) ? "home" : win32.basename(path) || "root";
  const used = new Set(seen.values());
  let label = base;
  for (let i = 2; used.has(label); i++) label = base + "\xB7" + i;
  seen.set(path, label);
  return label;
}

// src/core/time.ts
function localClock(timeZone) {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return (ts) => {
    const { year, month, day, hour, minute } = Object.fromEntries(
      format.formatToParts(ts).map((part) => [part.type, part.value])
    );
    return { date: `${year}-${month}-${day}`, hour: Number(hour), minute: Number(minute) };
  };
}
function calendar(year) {
  const dates = [];
  for (let ts = Date.UTC(year, 0); ts < Date.UTC(year + 1, 0); ts += 864e5)
    dates.push(new Date(ts).toISOString().slice(0, 10));
  return dates;
}

// src/core/sources/jsonl.ts
import { createReadStream } from "node:fs";
async function* lines(path) {
  let pending = "";
  for await (const chunk of createReadStream(path, { encoding: "utf8" })) {
    let start = 0;
    for (let end = chunk.indexOf("\n"); end !== -1; end = chunk.indexOf("\n", start)) {
      yield pending + chunk.slice(start, end);
      pending = "";
      start = end + 1;
    }
    pending += chunk.slice(start);
  }
  if (pending) yield pending;
}
async function* readJsonl(path, onBad) {
  let lineNo = 0;
  for await (const line of lines(path)) {
    lineNo++;
    const text = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (!text.trim()) continue;
    let record2;
    try {
      record2 = JSON.parse(text);
    } catch {
      onBad(lineNo);
      continue;
    }
    yield record2;
  }
}

// src/core/sources/claude-code.ts
var source = "claude-code";
var isRow = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var count = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0;
var name = (v) => typeof v === "string" && v.length ? v : void 0;
async function* transcripts(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* transcripts(path);
    else if (entry.name.endsWith(".jsonl") && (entry.isFile() || await isSource(path))) yield path;
  }
}
async function isSource(path, directory = false) {
  try {
    const info = await stat(path);
    return directory ? info.isDirectory() : info.isFile();
  } catch (error) {
    if (isRow(error) && error.code === "ENOENT") return false;
    throw error;
  }
}
async function* records(dir, warn) {
  const projects = join(dir, "projects");
  const history = join(dir, "history.jsonl");
  if (await isSource(projects, true)) {
    for await (const path of transcripts(projects)) {
      for await (const row of readJsonl(path, (n) => warn("Invalid Claude Code transcript line " + n))) {
        if (isRow(row) && (row.type === "user" || row.type === "assistant"))
          yield { row, history: false, cwd: name(row.cwd) };
      }
    }
  }
  if (await isSource(history)) {
    for await (const row of readJsonl(history, (n) => warn("Invalid Claude Code history line " + n))) {
      if (isRow(row) && typeof row.display === "string")
        yield { row, history: true, cwd: name(row.project) };
    }
  }
}
async function claudeCodeCwds(claudeDir) {
  const paths = /* @__PURE__ */ new Set();
  for await (const { cwd } of records(claudeDir, () => {
  })) if (cwd) paths.add(cwd);
  return [...paths];
}
function userText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const item of content) {
    if (!isRow(item)) continue;
    if (item.type === "tool_result") return "";
    if (item.type === "text" && typeof item.text === "string") parts.push(item.text);
  }
  return parts.join("\n");
}
function* assistantEvents(base, message, messages, tools) {
  const messageKey = name(message.id);
  if (messageKey && !messages.has(messageKey)) {
    messages.add(messageKey);
    const usage3 = message.usage;
    const tokens = isRow(usage3) ? {
      input: count(usage3.input_tokens),
      output: count(usage3.output_tokens),
      cacheWrite: count(usage3.cache_creation_input_tokens),
      cacheRead: count(usage3.cache_read_input_tokens)
    } : void 0;
    yield { ...base, kind: "assistant", messageKey, model: name(message.model), tokens };
  }
  if (!Array.isArray(message.content)) return;
  for (const item of message.content) {
    if (!isRow(item) || item.type !== "tool_use") continue;
    const id = name(item.id);
    if (!id || tools.has(id)) continue;
    tools.add(id);
    yield { ...base, kind: "tool", tool: name(item.name) ?? "other" };
  }
}
function splitTokens(total, usage3) {
  const model = isRow(usage3) ? usage3 : {};
  const inputWeight = count(model.inputTokens);
  const sum = inputWeight + count(model.outputTokens);
  if (!sum) return { input: total, output: 0, cacheWrite: 0, cacheRead: 0 };
  const input = Math.round(total * inputWeight / sum);
  return {
    input,
    output: total - input,
    cacheWrite: Math.round(total * count(model.cacheCreationInputTokens) / sum),
    cacheRead: Math.round(total * count(model.cacheReadInputTokens) / sum)
  };
}
async function* cacheEvents(dir, opts, transcriptDates, covered) {
  const path = join(dir, "stats-cache.json");
  if (!await isSource(path)) return;
  let cache;
  try {
    cache = JSON.parse(await readFile(path, "utf8"));
  } catch {
    opts.onWarn("Cannot read Claude Code stats-cache.json");
    return;
  }
  if (!isRow(cache)) return;
  const usage3 = isRow(cache.modelUsage) ? cache.modelUsage : {};
  const available = new Set(calendar(opts.year).filter((date) => !transcriptDates.has(date)));
  function* days(rows) {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!isRow(row) || typeof row.date !== "string" || !available.has(row.date)) continue;
      const ts = Date.parse(row.date + "T12:00:00");
      const base = { source, ts, sessionKey: "cache:" + row.date };
      yield { row, base, date: row.date };
    }
  }
  for (const { row, base, date } of days(cache.dailyModelTokens)) {
    if (!isRow(row.tokensByModel)) continue;
    for (const [model, amount] of Object.entries(row.tokensByModel)) {
      const total = count(amount);
      if (!total) continue;
      covered.add(date);
      yield { ...base, kind: "assistant", model, tokens: splitTokens(total, usage3[model]) };
    }
  }
  for (const { row, base, date } of days(cache.dailyActivity)) {
    const calls = count(row.toolCallCount);
    if (calls || count(row.sessionCount)) covered.add(date);
    for (let i = 0; i < calls; i++) yield { ...base, kind: "tool", tool: "other" };
  }
}
async function* claudeCodeEvents(claudeDir, opts) {
  const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const home = basename(claudeDir) === ".claude" ? dirname(claudeDir) : homedir();
  const transcriptSessions = /* @__PURE__ */ new Set();
  const messages = /* @__PURE__ */ new Set();
  const tools = /* @__PURE__ */ new Set();
  const covered = /* @__PURE__ */ new Set();
  const transcriptDates = /* @__PURE__ */ new Set();
  for await (const { row, history, cwd } of records(claudeDir, opts.onWarn)) {
    const id = name(row.sessionId);
    if (!id || history && transcriptSessions.has(id)) continue;
    if (!history) transcriptSessions.add(id);
    if (typeof row.timestamp !== "string" && typeof row.timestamp !== "number") continue;
    const ts = typeof row.timestamp === "string" ? Date.parse(row.timestamp) : row.timestamp;
    if (new Date(ts).getFullYear() !== opts.year) continue;
    const { date } = clock(ts);
    const base = {
      source,
      ts,
      sessionKey: createHash("sha256").update(source + ":" + id).digest("hex").slice(0, 16),
      project: cwd ? projectLabel(cwd, home, opts.labels) : void 0
    };
    const message = !history && isRow(row.message) ? row.message : void 0;
    if (!history && row.type === "assistant") {
      if (!message) continue;
      let emitted = false;
      for (const event of assistantEvents(base, message, messages, tools)) {
        emitted = true;
        yield event;
      }
      if (!emitted) continue;
    } else {
      if (!history) {
        if (row.isMeta === true || row.isSidechain === true || row.isCompactSummary === true) continue;
        const origin = isRow(row.origin) ? row.origin.kind : void 0;
        if (origin !== void 0 && origin !== "human") continue;
      }
      const text = userText(history ? row.display : message?.content);
      const start = text.trimStart();
      if (!start || /^<(command-name|local-command-stdout|task-notification|command-message)>/.test(start)) continue;
      if (start.startsWith("[Request interrupted by user")) {
        if (history) continue;
        yield { ...base, kind: "interrupt" };
      } else {
        yield { ...base, kind: "prompt", phraseHits: countPhrases(text), ...opts.includeText ? { text } : {} };
      }
    }
    covered.add(date);
    if (!history) transcriptDates.add(date);
  }
  yield* cacheEvents(claudeDir, opts, transcriptDates, covered);
  if (covered.size) {
    const sorted = [...covered].sort();
    const transcriptFrom = sorted.find((date) => transcriptDates.has(date));
    opts.onCoverage({ from: sorted[0], to: sorted[sorted.length - 1], ...transcriptFrom && { transcriptFrom } });
  }
}

// src/core/sources/codex.ts
import { createHash as createHash2 } from "node:crypto";
import { readdir as readdir2 } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { basename as basename2, dirname as dirname2, join as join2 } from "node:path";
var source2 = "codex";
var interactiveClients = /* @__PURE__ */ new Set(["codex-tui", "codex_cli_rs", "codex_vscode"]);
var isRow2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var name2 = (v) => typeof v === "string" && v.length ? v : void 0;
var count2 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0;
async function* transcripts2(dir) {
  const entries = await readdir2(dir, { withFileTypes: true }).catch((error) => {
    if (isRow2(error) && error.code === "ENOENT") return [];
    throw error;
  });
  for (const entry of entries) {
    const path = join2(dir, entry.name);
    if (entry.isDirectory()) yield* transcripts2(path);
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) yield path;
  }
}
async function* rollouts(dir, year) {
  const sessions = join2(dir, "sessions");
  for (let day = 25; day <= 31; day++)
    yield* transcripts2(join2(sessions, String(year - 1), "12", String(day)));
  yield* transcripts2(join2(sessions, String(year)));
}
async function codexCwds(codexDir, year = (/* @__PURE__ */ new Date()).getFullYear()) {
  const paths = /* @__PURE__ */ new Set();
  for await (const path of rollouts(codexDir, year)) {
    for await (const row of readJsonl(path, () => {
    })) {
      if (!isRow2(row) || row.type !== "session_meta" || !isRow2(row.payload)) break;
      const cwd = name2(row.payload.cwd);
      if (cwd) paths.add(cwd);
      break;
    }
  }
  return [...paths];
}
function userText2(payload) {
  if (payload.type === "user_message") return name2(payload.message);
  const item = payload.item;
  if (payload.type !== "item_completed" || !isRow2(item) || item.type !== "UserMessage") return;
  if (!Array.isArray(item.content)) return;
  const parts = [];
  for (const part of item.content)
    if (isRow2(part) && part.type === "text" && typeof part.text === "string") parts.push(part.text);
  return parts.join("\n");
}
var injected = /^(?:<(?:environment_context|user_instructions|subagent_notification|turn_aborted|skill)\b|# AGENTS\.md instructions\b|Another language model started to solve this problem\b)/i;
function usageDelta(info, key, totals) {
  if (!isRow2(info) || !isRow2(info.total_token_usage)) return;
  const usage3 = info.total_token_usage;
  const input = count2(usage3.input_tokens);
  const cacheRead = Math.min(input, count2(usage3.cached_input_tokens));
  const total = { input: input - cacheRead, cacheRead, output: count2(usage3.output_tokens), cacheWrite: 0 };
  const prev = totals.get(key);
  const delta = {
    input: total.input - (prev?.input ?? 0),
    cacheRead: total.cacheRead - (prev?.cacheRead ?? 0),
    output: total.output - (prev?.output ?? 0),
    cacheWrite: 0
  };
  totals.set(key, total);
  if (delta.input < 0 || delta.cacheRead < 0 || delta.output < 0) return;
  if (!delta.input && !delta.cacheRead && !delta.output) return;
  return delta;
}
async function* fileEvents(path, home, opts, totals) {
  let sessionKey;
  let cwd;
  let model;
  let interactive = false;
  let userTurn = true;
  let spawned = false;
  let replaying = false;
  let reviewing = false;
  for await (const row of readJsonl(path, (n) => opts.onWarn("Invalid Codex transcript line " + n))) {
    if (!isRow2(row) || !isRow2(row.payload)) continue;
    const payload = row.payload;
    if (row.type === "session_meta") {
      const id = name2(payload.id);
      if (!id || sessionKey) continue;
      sessionKey = createHash2("sha256").update(source2 + ":" + id).digest("hex").slice(0, 16);
      cwd = name2(payload.cwd);
      interactive = interactiveClients.has(name2(payload.originator) ?? "") && payload.source !== "exec";
      spawned = "parent_thread_id" in payload || "agent_path" in payload || "subagent_history_start_ordinal" in payload;
      continue;
    }
    if (!sessionKey) continue;
    if (row.type === "event_msg" && payload.type === "task_started") {
      const attribution = payload.turn_attribution;
      const trigger = isRow2(attribution) ? attribution.turn_trigger : void 0;
      userTurn = trigger === void 0 || trigger === "user";
      replaying = spawned && !!name2(payload.root_turn_id) && payload.root_turn_id === payload.turn_id;
      continue;
    }
    if (replaying) continue;
    if (row.type === "turn_context") {
      model = name2(payload.model);
      continue;
    }
    if (row.type !== "event_msg" && row.type !== "response_item") continue;
    const event = row.type === "event_msg";
    if (event && (payload.type === "entered_review_mode" || payload.type === "exited_review_mode")) {
      reviewing = payload.type === "entered_review_mode";
      continue;
    }
    const tokens = event && payload.type === "token_count" ? usageDelta(payload.info, sessionKey, totals) : void 0;
    if (typeof row.timestamp !== "string") continue;
    const ts = Date.parse(row.timestamp);
    if (new Date(ts).getFullYear() !== opts.year) continue;
    let detail;
    if (tokens) {
      detail = { kind: "assistant", model, tokens };
    } else if (!event && (payload.type === "function_call" || payload.type === "custom_tool_call")) {
      detail = { kind: "tool", tool: name2(payload.name) ?? "other" };
    } else if (!event && (payload.type === "web_search_call" || payload.type === "tool_search_call")) {
      detail = { kind: "tool", tool: payload.type === "web_search_call" ? "web_search" : "tool_search" };
    } else if (event && payload.type === "turn_aborted") {
      detail = { kind: "interrupt" };
    } else {
      if (!event || !interactive || !userTurn || spawned || reviewing) continue;
      const text = userText2(payload);
      if (!text?.trim() || injected.test(text.trimStart())) continue;
      detail = { kind: "prompt", phraseHits: countPhrases(text), ...opts.includeText ? { text } : {} };
    }
    yield { source: source2, sessionKey, ts, project: cwd ? projectLabel(cwd, home, opts.labels) : void 0, ...detail };
  }
}
async function* codexEvents(codexDir, opts) {
  const home = basename2(codexDir) === ".codex" ? dirname2(codexDir) : homedir2();
  const totals = /* @__PURE__ */ new Map();
  let files = 0;
  let first = Infinity;
  let last = -Infinity;
  for await (const path of rollouts(codexDir, opts.year)) {
    for await (const event of fileEvents(path, home, opts, totals)) {
      first = Math.min(first, event.ts);
      last = Math.max(last, event.ts);
      yield event;
    }
    if (++files % 250 === 0) opts.onProgress?.(files);
  }
  if (first <= last) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const from = clock(first).date;
    opts.onCoverage({ from, to: clock(last).date, transcriptFrom: from });
  }
}

// src/core/sources/git.ts
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { homedir as homedir3 } from "node:os";
import { basename as basename3, dirname as dirname3, resolve as resolve2 } from "node:path";
import { promisify } from "node:util";
var run = promisify(execFile);
async function git(args, maxBuffer = 64 * 1024 * 1024) {
  const { stdout } = await run("git", args, { maxBuffer });
  return stdout.replace(/\r?\n$/, "");
}
function* commits(log, project) {
  let event;
  for (const line of log.split("\n")) {
    const header = /^([a-f0-9]{40,64})\t(\d+)$/.exec(line);
    if (header) {
      if (event) yield event;
      const key = header[1].slice(0, 12);
      event = {
        source: "claude-code",
        kind: "commit",
        sessionKey: "git:" + key,
        ts: Number(header[2]) * 1e3,
        project,
        commit: { key, added: 0, deleted: 0 }
      };
      continue;
    }
    const counts = /^(\d+)\t(\d+)\t/.exec(line);
    if (counts && event?.commit) {
      event.commit.added += Number(counts[1]);
      event.commit.deleted += Number(counts[2]);
    }
  }
  if (event) yield event;
}
async function resolveProjectRoots(cwds, labels) {
  const repos = /* @__PURE__ */ new Map();
  let skipped = 0;
  for (const cwd of new Set(cwds.map((path) => resolve2(path)))) {
    try {
      const revParse = (flag) => git(["-C", cwd, "rev-parse", "--path-format=absolute", flag]);
      const common = await realpath(await revParse("--git-common-dir"));
      let label = repos.get(common);
      if (!label) {
        let root = dirname3(common);
        if (basename3(common) !== ".git") {
          root = await revParse("--is-bare-repository") === "true" ? common : await revParse("--show-toplevel");
        }
        label = projectLabel(root, homedir3(), labels);
        repos.set(common, label);
      }
      labels.set(cwd, label);
    } catch {
      skipped++;
    }
  }
  return { repos, skipped };
}
async function* gitEvents(locations, emails, opts) {
  const roots = Array.isArray(locations) ? await resolveProjectRoots(locations, opts.labels) : locations;
  if (!roots.repos.size && !roots.skipped) return;
  const authors = new Set(emails.map((email) => email.trim()).filter(Boolean));
  try {
    const email = (await git(["config", "--global", "user.email"])).trim();
    if (email) authors.add(email);
  } catch (error) {
    if (error.code === "ENOENT") {
      opts.onWarn("Git unavailable, skipping commits");
      return;
    }
  }
  if (!authors.size) {
    opts.onWarn("No Git email configured, skipping commits");
    return;
  }
  const start = Date.UTC(opts.year - 1, 11, 31);
  const end = Date.UTC(opts.year + 1, 0, 2);
  const args = [
    "log",
    "--branches",
    "--no-merges",
    "--since=" + (opts.year - 1) + "-01-01T00:00:00Z",
    "--fixed-strings",
    ...Array.from(authors, (email) => "--author=<" + email + ">"),
    "--pretty=%H%x09%at",
    "--numstat"
  ];
  let skipped = roots.skipped;
  let oversized = 0;
  for (const [common, label] of roots.repos) {
    let log;
    try {
      log = await git(["--git-dir", common, ...args], opts.logMaxBuffer);
    } catch (error) {
      if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") oversized++;
      else skipped++;
      continue;
    }
    for (const event of commits(log, label)) {
      if (event.ts >= start && event.ts < end) yield event;
    }
  }
  if (oversized) opts.onWarn(oversized + " repos skipped: git output too large");
  if (skipped) opts.onWarn("Skipped Git locations: " + skipped);
}

// src/cli/paths.ts
import { mkdir } from "node:fs/promises";
import { homedir as homedir4 } from "node:os";
import { dirname as dirname4, join as join3 } from "node:path";

// src/core/stats-file.ts
import { createHash as createHash3 } from "node:crypto";
import { readFile as readFile2, writeFile } from "node:fs/promises";
import { hostname } from "node:os";
function machineId() {
  return createHash3("sha256").update(hostname()).digest("hex").slice(0, 8);
}
function createStatsFile(raw, tool) {
  const machine = machineId();
  return { kind: "yearwoven.stats", schemaVersion: 1, tool, machine, generatedAt: (/* @__PURE__ */ new Date()).toISOString(), raw };
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hasAggregates(raw) {
  return isRecord(raw) && Number.isInteger(raw.year) && typeof raw.timeZone === "string" && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings) && isRecord(raw.projects) && isRecord(raw.models) && isRecord(raw.tokensBySource) && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && isRecord(raw.days) && Object.values(raw.days).every((day) => isRecord(day) && typeof day.midnightPrompt === "boolean" && typeof day.slots === "string" && /^[0-9a-f]{24}$/i.test(day.slots)) && isRecord(raw.sessions) && Object.values(raw.sessions).every((s) => isRecord(s) && typeof s.minutes === "number");
}
function parseStatsFile(file) {
  if (!file || typeof file !== "object" || !("kind" in file) || file.kind !== "yearwoven.stats")
    throw new Error("Invalid stats file kind. Expected yearwoven.stats");
  if (!("schemaVersion" in file) || file.schemaVersion !== 1)
    throw new Error("Unsupported stats file schemaVersion. Expected 1");
  if (!("machine" in file) || typeof file.machine !== "string" || !("tool" in file) || typeof file.tool !== "string" || !("generatedAt" in file) || typeof file.generatedAt !== "string" || !("raw" in file) || !hasAggregates(file.raw))
    throw new Error("Incomplete yearwoven.stats file");
  return file;
}
async function writeStatsFile(path, f) {
  await writeFile(path, JSON.stringify(f) + "\n", { mode: 384 });
}

// src/cli/paths.ts
function outputDir(year) {
  return join3(homedir4(), "yearwoven", String(year));
}
function collectPath(year, machine = machineId()) {
  return join3(outputDir(year), `stats.${machine}.json`);
}
async function saveStats(raw, out, command) {
  const file = createStatsFile(raw, "yearwoven");
  const path = out ?? (command === "collect" ? collectPath(raw.year, file.machine) : join3(outputDir(raw.year), "stats.json"));
  await mkdir(dirname4(path), { recursive: true, mode: 448 });
  await writeStatsFile(path, file);
  return path;
}

// src/cli/digest.ts
async function identities() {
  const redact = [userInfo().username];
  for (const key of ["user.name", "user.email"]) {
    try {
      const { stdout } = await promisify2(execFile2)("git", ["config", "--get-all", key]);
      redact.push(...stdout.trim().split(/\r?\n/));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === 1))
        console.error("Could not read Git " + key + " for redaction");
    }
  }
  return redact;
}
async function saveDigest(file, out) {
  const path = out ?? join4(outputDir(file.year), "digest.json");
  await mkdir2(dirname5(path), { recursive: true, mode: 448 });
  const json = JSON.stringify(file) + "\n";
  const handle = await open(path, "w", 384);
  try {
    await handle.chmod(384);
    await handle.writeFile(json);
  } finally {
    await handle.close();
  }
  console.error(`${path} (${Buffer.byteLength(json)} bytes, ${file.samples.length} samples)`);
  console.error("Review this file before giving it to an AI \u2014 it contains short excerpts of your prompts.");
}
async function digest({
  year,
  profile,
  out,
  claudeDir = join4(homedir5(), ".claude"),
  codexDir = join4(homedir5(), ".codex")
}) {
  const labels = /* @__PURE__ */ new Map();
  await resolveProjectRoots([...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year)], labels);
  let warnings = 0;
  const opts = { year, labels, includeText: true, onWarn: () => warnings++, onCoverage: () => {
  } };
  async function* events() {
    yield* claudeCodeEvents(claudeDir, opts);
    yield* codexEvents(codexDir, opts);
  }
  const file = await buildDigest(events(), profile, year, { year, redact: await identities() });
  if (warnings) console.error("Source warnings: " + warnings);
  await saveDigest(file, out);
}

// src/cli/args.ts
var usage = `Usage:
  yearwoven  (collect, then build --open)
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]\u2026 [--import <zip|json>]\u2026 [--no-git]
  yearwoven merge <stats\u2026 | digests\u2026> [--out <file>]
  yearwoven digest [--profile cli|web] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven apply <enrichment.json> [--stats <file>] [--out <file>]
  yearwoven build [--yearbook <file> | --stats <file>[,<file>\u2026]\u2026] [--out <dir>] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file.
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`;
var UsageError = class extends Error {
};
var buildDefaults = { host: "127.0.0.1", port: 4173 };
var options = {
  collect: ["--year", "--out", "--claude-dir", "--codex-dir", "--git-email", "--import", "--no-git"],
  merge: ["--out"],
  digest: ["--profile", "--out", "--year", "--claude-dir", "--codex-dir"],
  apply: ["--stats", "--out"],
  build: ["--yearbook", "--stats", "--out", "--open", "--host", "--port"]
};
function isCommand(name3) {
  return Object.hasOwn(options, name3);
}
function parseArgs(argv) {
  if (argv.includes("--help") || argv.includes("-h")) return { command: "help" };
  const [command = "collect", ...args] = argv;
  if (!isCommand(command)) throw new UsageError("Unknown command: " + command);
  const allowed = options[command];
  const files = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!flag.startsWith("-")) {
      files.push(flag);
      continue;
    }
    if (!allowed.includes(flag)) throw new UsageError("Unknown flag: " + flag);
    if (flags.has(flag) && flag !== "--git-email" && flag !== "--import" && !(command === "build" && flag === "--stats"))
      throw new UsageError("Duplicate flag: " + flag);
    if (flag === "--no-git" || flag === "--open") {
      flags.set(flag, []);
      continue;
    }
    const value = args[++i];
    if (!value || value.startsWith("-")) throw new UsageError("Missing value for " + flag);
    flags.set(flag, [...flags.get(flag) ?? [], value]);
  }
  if (command !== "merge" && command !== "apply" && files.length)
    throw new UsageError("Unexpected file for " + command);
  const get = (flag) => flags.get(flag)?.[0];
  const out = get("--out");
  const year = get("--year");
  if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError("Expected a four-digit year");
  const sources2 = {
    year: year ? Number(year) : (/* @__PURE__ */ new Date()).getFullYear(),
    claudeDir: get("--claude-dir"),
    codexDir: get("--codex-dir")
  };
  switch (command) {
    case "collect": {
      return {
        command,
        out,
        ...sources2,
        thenBuild: !argv.length,
        noGit: flags.has("--no-git"),
        gitEmails: flags.get("--git-email") ?? [],
        imports: flags.get("--import") ?? []
      };
    }
    case "merge":
      if (!files.length) throw new UsageError("Expected at least one stats or digest file");
      return { command, out, files };
    case "digest": {
      const profile = get("--profile") ?? "cli";
      if (profile !== "cli" && profile !== "web") throw new UsageError("Expected profile cli or web");
      return { command, out, ...sources2, profile };
    }
    case "apply":
      if (files.length !== 1) throw new UsageError("Expected one enrichment file");
      return { command, out, enrichment: files[0], stats: get("--stats") };
    case "build": {
      const yearbook = get("--yearbook");
      const stats = (flags.get("--stats") ?? []).flatMap((value) => value.split(","));
      if (stats.includes("")) throw new UsageError("Expected a file for --stats");
      if (yearbook && stats.length) throw new UsageError("Choose either --yearbook or --stats");
      const port = get("--port") ?? String(buildDefaults.port);
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError("Expected a port from 1 to 65535");
      return {
        command,
        out,
        yearbook,
        stats,
        open: flags.has("--open"),
        host: get("--host") ?? buildDefaults.host,
        port: Number(port)
      };
    }
  }
}

// src/cli/build.ts
import { mkdir as mkdir3, readFile as readFile4, writeFile as writeFile2 } from "node:fs/promises";
import { join as join6 } from "node:path";

// src/core/badges.ts
function computeBadges(s) {
  const badges = [];
  function award(id, name3, value, threshold) {
    if (value >= threshold) badges.push({ id, name: name3, value });
  }
  award("streak7", "Seven Day Streak", s.longestStreak.days, 7);
  award("streak30", "Thirty Day Streak", s.longestStreak.days, 30);
  award("centurion", "Centurion", s.activeDays, 100);
  award("fullCalendar", "Full Calendar", s.months.filter((n) => n > 0).length, 12);
  award("midnightOil", "Midnight Oil", s.midnightDays ?? 0, 20);
  award("longHaul", "Long Haul", s.longestSession.minutes, 240);
  award("modelCollector", "Model Collector", new Set(s.models.filter((m) => m.name !== "unknown").map((m) => m.family)).size, 4);
  award("toolbox", "Toolbox", s.toolCalls, 1e3);
  award("bilingual", "Bilingual", [s.bySource["claude-code"], s.bySource.codex].filter((x) => x.sessions > 0).length, 2);
  award("commitMachine", "Commit Machine", s.commits.count, 1e3);
  if (s.prompts) award("polite", "Polite", 100 * s.phrases.thanks / s.prompts, 5);
  return badges;
}

// src/core/pricing.json
var pricing_default = {
  asOf: "2026-12-12",
  models: [
    {
      match: "^claude-fable-5-2$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-fable-5-1$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 0.25,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-fable-5$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-haiku-5-5$",
      input: 0.1,
      output: 0.5,
      cacheWrite: 0.125,
      cacheRead: 0.01,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-haiku-4-5(?:-20251001)?$",
      input: 1,
      output: 5,
      cacheWrite: 1.25,
      cacheRead: 0.1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5-2$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5-1$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 0.25,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-5-5$",
      input: 4,
      output: 20,
      cacheWrite: 5,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-8$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-7$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-6$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-5(?:-20251101)?$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-1(?:-20250805)?$",
      input: 15,
      output: 75,
      cacheWrite: 18.75,
      cacheRead: 1.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-5$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4(?:-20250514)?$",
      input: 15,
      output: 75,
      cacheWrite: 18.75,
      cacheRead: 1.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-5-5$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4-6$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4-5(?:-20250929)?$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-5$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4(?:-20250514)?$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^gpt-5\\.3-codex$",
      input: 1.75,
      output: 14,
      cacheWrite: 0,
      cacheRead: 0.175,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-terra$",
      input: 2,
      output: 12,
      cacheWrite: 2.5,
      cacheRead: 0.2,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-luna$",
      input: 0.2,
      output: 1.2,
      cacheWrite: 0.25,
      cacheRead: 0.02,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-sol$",
      input: 5,
      output: 30,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.3-astra$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.4,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.2-astra$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.4,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.1-sol$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.1,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6-astra$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.4$",
      input: 2.5,
      output: 15,
      cacheWrite: 0,
      cacheRead: 0.25,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.5$",
      input: 5,
      output: 30,
      cacheWrite: 0,
      cacheRead: 0.5,
      source: "https://developers.openai.com/api/docs/pricing/"
    }
  ]
};

// src/core/pricing.ts
var defaultPricing = pricing_default;
function priceFor(model, t) {
  return t.models.find((row) => new RegExp(row.match, "i").test(model));
}
function costUsd(tokens, p) {
  return (tokens.input * p.input + tokens.output * p.output + tokens.cacheWrite * p.cacheWrite + tokens.cacheRead * p.cacheRead) / 1e6;
}

// src/core/stats-builder.ts
var hours = () => Array(24).fill(0);
var emptyTokens = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
function addTokens(target, delta) {
  target.input += delta.input;
  target.output += delta.output;
  target.cacheWrite += delta.cacheWrite;
  target.cacheRead += delta.cacheRead;
}
function newDay() {
  return {
    prompts: 0,
    assistant: 0,
    tools: 0,
    interrupts: 0,
    sessions: [],
    minutes: 0,
    slots: "0".repeat(24),
    midnightPrompt: false,
    tokens: emptyTokens(),
    bySource: { "claude-code": 0, codex: 0, "claude-web": 0, chatgpt: 0 }
  };
}
function newProject() {
  return {
    sessions: [],
    days: [],
    prompts: 0,
    tools: 0,
    commitKeys: [],
    added: 0,
    deleted: 0,
    hours: hours(),
    tokensByModel: /* @__PURE__ */ Object.create(null)
  };
}
var StatsBuilder = class {
  clock;
  raw;
  times = /* @__PURE__ */ new Map();
  messages = /* @__PURE__ */ new Set();
  commits = /* @__PURE__ */ new Set();
  members = /* @__PURE__ */ new Map();
  constructor(year, timeZone) {
    this.clock = localClock(timeZone);
    this.raw = {
      year,
      timeZone,
      days: {},
      hours: hours(),
      sessions: /* @__PURE__ */ Object.create(null),
      projects: /* @__PURE__ */ Object.create(null),
      models: /* @__PURE__ */ Object.create(null),
      tools: /* @__PURE__ */ Object.create(null),
      tokensBySource: {},
      coverage: {},
      warnings: [],
      phrases: { thanks: 0, please: 0, sorry: 0, wait: 0, perfect: 0, wtf: 0, lgtm: 0, again: 0 }
    };
  }
  setCoverage(source3, coverage) {
    this.raw.coverage[source3] = { ...coverage };
  }
  warn(msg) {
    this.raw.warnings.push(msg);
  }
  include(list, key) {
    let seen = this.members.get(list);
    if (!seen) this.members.set(list, seen = /* @__PURE__ */ new Set());
    if (seen.has(key)) return;
    seen.add(key);
    list.push(key);
  }
  add(e) {
    const { date, hour } = this.clock(e.ts);
    const raw = this.raw;
    if (!date.startsWith(`${raw.year}-`)) return;
    if (e.kind === "commit") {
      if (!e.commit || this.commits.has(e.commit.key)) return;
      this.commits.add(e.commit.key);
      const project2 = raw.projects[e.project ?? "unknown"] ??= newProject();
      project2.commitKeys.push(e.commit.key);
      project2.added += e.commit.added;
      project2.deleted += e.commit.deleted;
      return;
    }
    if (e.kind === "assistant" && e.messageKey !== void 0) {
      const key = e.source + ":" + e.messageKey;
      if (this.messages.has(key)) return;
      this.messages.add(key);
    }
    const { sessionKey, ts, source: source3 } = e;
    const day = raw.days[date] ??= newDay();
    const session = raw.sessions[sessionKey] ??= { source: source3, first: ts, last: ts, prompts: 0, tools: 0, minutes: 0 };
    session.first = Math.min(session.first, ts);
    session.last = Math.max(session.last, ts);
    if (e.project !== void 0) session.project ??= e.project;
    let times = this.times.get(sessionKey);
    if (!times) this.times.set(sessionKey, times = []);
    times.push(ts);
    this.include(day.sessions, sessionKey);
    const project = e.project === void 0 ? void 0 : raw.projects[e.project] ??= newProject();
    if (project) this.include(project.sessions, sessionKey);
    switch (e.kind) {
      case "prompt":
        day.prompts++;
        day.bySource[source3]++;
        if (hour < 5) day.midnightPrompt = true;
        raw.hours[hour]++;
        session.prompts++;
        if (project) {
          this.include(project.days, date);
          project.prompts++;
          project.hours[hour]++;
        }
        if (e.phraseHits) {
          for (const key of phraseKeys) raw.phrases[key] += e.phraseHits[key] ?? 0;
        }
        break;
      case "tool": {
        const name3 = e.tool ?? "other";
        raw.tools[name3] = (raw.tools[name3] ?? 0) + 1;
        day.tools++;
        session.tools++;
        if (project) project.tools++;
        break;
      }
      case "interrupt":
        day.interrupts++;
        break;
      case "assistant": {
        day.assistant++;
        if (!e.model && !e.tokens) break;
        const model = e.model ?? "unknown";
        const usage3 = raw.models[model] ??= { ...emptyTokens(), messages: 0 };
        usage3.messages++;
        if (!e.tokens) break;
        addTokens(usage3, e.tokens);
        addTokens(day.tokens, e.tokens);
        const sourceModels = raw.tokensBySource[source3] ??= /* @__PURE__ */ Object.create(null);
        addTokens(sourceModels[model] ??= emptyTokens(), e.tokens);
        if (project) addTokens(project.tokensByModel[model] ??= emptyTokens(), e.tokens);
        break;
      }
    }
  }
  result() {
    const slots = /* @__PURE__ */ new Map();
    for (const day of Object.values(this.raw.days)) day.minutes = 0;
    for (const [key, times] of this.times) {
      if (!this.raw.sessions[key].prompts) continue;
      times.sort((a, b) => a - b);
      let active = 0;
      for (let i = 0; i < times.length; i++) {
        const { date, hour, minute } = this.clock(times[i]);
        const slot = hour * 4 + Math.floor(minute / 15);
        slots.set(date, (slots.get(date) ?? 0n) | 1n << BigInt(slot));
        if (!i) continue;
        const gap = times[i] - times[i - 1];
        if (gap === 0 || gap > 30 * 6e4) continue;
        active += gap;
        this.raw.days[date].minutes += gap / 6e4;
      }
      this.raw.sessions[key].minutes = active / 6e4;
    }
    for (const [date, bits] of slots) this.raw.days[date].slots = bits.toString(16).padStart(24, "0");
    return this.raw;
  }
};

// src/core/derive.ts
var sources = ["claude-code", "codex", "claude-web", "chatgpt"];
var families = [
  [/^claude-opus/i, "claude-opus"],
  [/^claude-sonnet/i, "claude-sonnet"],
  [/^claude-haiku/i, "claude-haiku"],
  [/^claude-fable/i, "claude-fable"],
  [/^gpt-.*-sol/i, "gpt-sol"],
  [/^gpt-.*-astra/i, "gpt-astra"],
  [/^gpt-/i, "gpt"],
  [/^o/i, "o"]
];
var categories = /* @__PURE__ */ new Map([
  ["Edit", "edit"],
  ["Write", "edit"],
  ["MultiEdit", "edit"],
  ["apply_patch", "edit"],
  ["Read", "read"],
  ["Grep", "search"],
  ["Glob", "search"],
  ["Bash", "shell"],
  ["shell", "shell"],
  ["exec_command", "shell"],
  ["WebFetch", "web"],
  ["WebSearch", "web"],
  ["web_search", "web"],
  ["Agent", "agent"],
  ["Task", "agent"]
]);
function peak(hours2, width) {
  const sums = hours2.map((value, i) => {
    for (let j = 1; j < width; j++) value += hours2[(i + j) % 24];
    return value;
  });
  return sums.indexOf(Math.max(...sums));
}
function costs(raw, table) {
  const cost = {
    usd: 0,
    asOf: table.asOf,
    unpriced: [],
    byModel: /* @__PURE__ */ Object.create(null),
    byProject: /* @__PURE__ */ Object.create(null),
    bySource: { "claude-code": 0, codex: 0, "claude-web": 0, chatgpt: 0 }
  };
  const prices = new Map(Object.keys(raw.models).map((name3) => [name3, priceFor(name3, table)]));
  function subtotal(models) {
    let usd = 0;
    for (const [name3, tokens] of Object.entries(models)) {
      const price = prices.get(name3);
      if (price) usd += costUsd(tokens, price);
    }
    return usd;
  }
  for (const [name3, price] of prices) {
    if (!price) cost.unpriced.push(name3);
    else {
      cost.byModel[name3] = costUsd(raw.models[name3], price);
      cost.usd += cost.byModel[name3];
    }
  }
  for (const source3 of sources) cost.bySource[source3] = subtotal(raw.tokensBySource?.[source3] ?? {});
  for (const [label, project] of Object.entries(raw.projects))
    cost.byProject[label] = subtotal(project.tokensByModel);
  return cost;
}
function usage2(raw) {
  const tokens = { ...emptyTokens(), total: 0 };
  const models = Object.entries(raw.models).map(([name3, { messages, ...counts }]) => {
    addTokens(tokens, counts);
    const family = families.find(([pattern]) => pattern.test(name3))?.[1] ?? "other";
    return { name: name3, family, tokens: counts, messages };
  });
  tokens.total = tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
  const toolCategories = {
    edit: 0,
    read: 0,
    search: 0,
    shell: 0,
    web: 0,
    agent: 0,
    other: 0
  };
  let mcpToolCalls = 0;
  for (const [name3, count3] of Object.entries(raw.tools)) {
    if (name3.startsWith("mcp__")) mcpToolCalls += count3;
    toolCategories[categories.get(name3) ?? "other"] += count3;
  }
  return { tokens, models, toolCategories, mcpToolCalls };
}
function growth(raw, dates) {
  function window(days) {
    const sessions = /* @__PURE__ */ new Set();
    let minutes = 0, prompts = 0, tools = 0, interrupts = 0;
    for (const date of days) {
      const day = raw.days[date];
      if (!day) continue;
      for (const key of day.sessions) if (raw.sessions[key]?.prompts > 0) sessions.add(key);
      minutes += day.minutes;
      prompts += day.prompts;
      tools += day.tools;
      interrupts += day.interrupts;
    }
    return {
      sessionMinutes: sessions.size ? minutes / sessions.size : 0,
      autonomy: prompts ? tools / prompts : 0,
      interruptsPerSession: sessions.size ? interrupts / sessions.size : 0
    };
  }
  const early = window(dates.slice(0, 90));
  const late = window(dates.slice(-90));
  return {
    sessionMinutes: { early: early.sessionMinutes, late: late.sessionMinutes },
    autonomy: { early: early.autonomy, late: late.autonomy },
    interruptsPerSession: { early: early.interruptsPerSession, late: late.interruptsPerSession }
  };
}
function countSessions(raw) {
  const runs = Object.values(raw.sessions);
  const sessions = runs.filter((s) => s.prompts > 0).length;
  return { sessions, agentRuns: runs.length - sessions };
}
function activity(raw) {
  const dates = calendar(raw.year);
  const observed = Object.keys(raw.days).sort();
  const coverage = Object.values(raw.coverage);
  const covered = coverage.length ? dates.filter((date) => coverage.some((c) => c.from <= date && date <= c.to)) : dates.filter((date) => date >= observed[0] && date <= observed[observed.length - 1]);
  const daily = dates.map((date) => raw.days[date]?.prompts ?? 0);
  const months = Array(12).fill(0);
  let activeDays = 0, midnightDays = 0, prompts = 0, toolCalls = 0, interrupts = 0;
  let run2 = 0, currentStreak = 0;
  let longestStreak = { days: 0, from: "", to: "" };
  let totalMinutes = 0;
  let biggestDay = { date: "", prompts: 0, activeMinutes: 0 };
  const bySource = Object.fromEntries(sources.map((source3) => [source3, { prompts: 0, sessions: 0, agentRuns: 0, share: 0 }]));
  for (const [i, date] of dates.entries()) {
    const day = raw.days[date];
    if (day) {
      prompts += day.prompts;
      toolCalls += day.tools;
      interrupts += day.interrupts;
      if (day.midnightPrompt) midnightDays++;
      for (const source3 of sources) bySource[source3].prompts += day.bySource[source3];
      const activeMinutes = BigInt("0x" + day.slots).toString(2).replaceAll("0", "").length * 15;
      totalMinutes += activeMinutes;
      if (day.prompts > biggestDay.prompts)
        biggestDay = { date, prompts: day.prompts, activeMinutes };
    }
    if (daily[i]) {
      activeDays++;
      months[Number(date.slice(5, 7)) - 1] += daily[i];
      run2++;
      if (run2 > longestStreak.days)
        longestStreak = { days: run2, from: dates[i - run2 + 1], to: date };
    } else run2 = 0;
    if (date === covered.at(-1)) currentStreak = run2;
  }
  let longestSession = { minutes: 0, prompts: 0 };
  for (const { source: source3, minutes = 0, prompts: prompts2, project } of Object.values(raw.sessions)) {
    if (prompts2 === 0) {
      bySource[source3].agentRuns++;
      continue;
    }
    bySource[source3].sessions++;
    if (minutes > longestSession.minutes || minutes === longestSession.minutes && prompts2 > longestSession.prompts)
      longestSession = { minutes, prompts: prompts2, project };
  }
  for (const item of Object.values(bySource)) item.share = prompts ? item.prompts / prompts : 0;
  const start = peak(raw.hours, 3);
  const peakHours = [start, (start + 3) % 24];
  return {
    activeHours: Math.round(totalMinutes / 60 * 10) / 10,
    daily,
    months,
    activeDays,
    midnightDays,
    prompts,
    toolCalls,
    interrupts,
    currentStreak,
    longestStreak,
    biggestDay,
    bySource,
    ...countSessions(raw),
    longestSession,
    hours: raw.hours,
    peakHours,
    growth: growth(raw, covered)
  };
}
function derive(raw, pricing) {
  const cost = costs(raw, pricing);
  const commits2 = { count: 0, added: 0, deleted: 0 };
  const projects = Object.entries(raw.projects).map(([label, p]) => {
    commits2.count += p.commitKeys.length;
    commits2.added += p.added;
    commits2.deleted += p.deleted;
    const sessions = p.sessions.map((key) => raw.sessions[key]).filter((s) => s?.prompts > 0);
    return {
      label,
      sessions: sessions.length,
      cliSessions: sessions.filter((s) => s.source === "claude-code" || s.source === "codex").length,
      activeDays: p.days.length,
      prompts: p.prompts,
      commits: p.commitKeys.length,
      added: p.added,
      deleted: p.deleted,
      peakHour: p.hours.some(Boolean) ? peak(p.hours, 1) : null,
      costUsd: cost.byProject[label]
    };
  }).sort((a, b) => b.activeDays - a.activeDays);
  const stats = {
    ...activity(raw),
    ...usage2(raw),
    projects,
    commits: commits2,
    cost,
    phrases: raw.phrases,
    coverage: raw.coverage,
    badges: []
  };
  stats.badges = computeBadges(stats);
  return stats;
}

// src/core/merge.ts
function mergeRecords(a, b, combine) {
  const result = /* @__PURE__ */ Object.create(null);
  for (const [key, value] of Object.entries(a))
    result[key] = Object.hasOwn(b, key) ? combine(value, b[key], key) : structuredClone(value);
  for (const [key, value] of Object.entries(b))
    if (!Object.hasOwn(a, key)) result[key] = structuredClone(value);
  return result;
}
function sumCounts(a, b) {
  const result = Object.assign(/* @__PURE__ */ Object.create(null), a);
  for (const key of Object.keys(b)) result[key] = (result[key] ?? 0) + b[key];
  return result;
}
function sumTokens(a, b) {
  const result = { ...a };
  addTokens(result, b);
  return result;
}
var sumHours = (a, b) => a.map((n, i) => n + b[i]);
var union = (a, b) => [.../* @__PURE__ */ new Set([...a, ...b])].sort();
function mergeDay(a, b) {
  return {
    prompts: a.prompts + b.prompts,
    assistant: a.assistant + b.assistant,
    tools: a.tools + b.tools,
    interrupts: a.interrupts + b.interrupts,
    slots: (BigInt("0x" + a.slots) | BigInt("0x" + b.slots)).toString(16).padStart(24, "0"),
    minutes: a.minutes + b.minutes,
    sessions: union(a.sessions, b.sessions),
    tokens: sumTokens(a.tokens, b.tokens),
    bySource: sumCounts(a.bySource, b.bySource),
    midnightPrompt: a.midnightPrompt || b.midnightPrompt
  };
}
function mergeSession(a, b) {
  const project = [a.project, b.project].sort()[0];
  return {
    source: a.source,
    first: Math.min(a.first, b.first),
    last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts),
    tools: Math.max(a.tools, b.tools),
    minutes: Math.max(a.minutes, b.minutes),
    ...project !== void 0 && { project }
  };
}
function mergeProject(a, b) {
  const commitKeys = union(a.commitKeys, b.commitKeys);
  const overlap = commitKeys.length < a.commitKeys.length + b.commitKeys.length;
  return {
    sessions: union(a.sessions, b.sessions),
    days: union(a.days, b.days),
    commitKeys,
    prompts: a.prompts + b.prompts,
    tools: a.tools + b.tools,
    hours: sumHours(a.hours, b.hours),
    tokensByModel: mergeRecords(a.tokensByModel, b.tokensByModel, sumTokens),
    added: overlap ? Math.max(a.added, b.added) : a.added + b.added,
    deleted: overlap ? Math.max(a.deleted, b.deleted) : a.deleted + b.deleted
  };
}
function mergeCoverage(a, b) {
  const result = {
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to
  };
  const first = [a.transcriptFrom, b.transcriptFrom].sort()[0];
  if (first !== void 0) result.transcriptFrom = first;
  return result;
}
function mergeStatsFiles(files) {
  if (!files.length) throw new Error("Expected at least one stats file");
  const raws = files.map(({ raw, machine }) => ({
    ...raw,
    warnings: raw.warnings.map((message) => `[${machine}] ${message}`)
  }));
  const collisions = /* @__PURE__ */ new Set();
  const merged = raws.reduce((a, b) => {
    if (a.year !== b.year) throw new Error(`Cannot merge different years (${a.year} and ${b.year})`);
    return {
      year: a.year,
      timeZone: a.timeZone,
      days: mergeRecords(a.days, b.days, mergeDay),
      hours: sumHours(a.hours, b.hours),
      sessions: mergeRecords(a.sessions, b.sessions, (x, y, key) => {
        collisions.add(key);
        return mergeSession(x, y);
      }),
      projects: mergeRecords(a.projects, b.projects, mergeProject),
      models: mergeRecords(a.models, b.models, (x, y) => ({
        ...sumTokens(x, y),
        messages: x.messages + y.messages
      })),
      tokensBySource: mergeRecords(
        a.tokensBySource,
        b.tokensBySource,
        (x, y) => mergeRecords(x, y, sumTokens)
      ),
      tools: sumCounts(a.tools, b.tools),
      phrases: sumCounts(a.phrases, b.phrases),
      coverage: mergeRecords(a.coverage, b.coverage, mergeCoverage),
      warnings: [...a.warnings, ...b.warnings]
    };
  });
  if (collisions.size)
    merged.warnings.push(`${collisions.size} sessions appear in more than one stats file; their per-day counts may be doubled`);
  if (raws.some((raw) => raw.timeZone !== merged.timeZone))
    merged.warnings.push(`Stats files use different time zones. Keeping ${merged.timeZone}`);
  return merged;
}
function merge(files) {
  if (!files.length) throw new Error("Expected at least one file");
  if (files.every((f) => f.kind === "yearwoven.digest")) return mergeDigests(files);
  if (files.every((f) => f.kind === "yearwoven.stats")) return mergeStatsFiles(files);
  throw new Error("Cannot merge stats and digests together");
}

// src/cli/merge.ts
import { readFile as readFile3 } from "node:fs/promises";

// src/core/types.ts
var sourceIds = ["claude-code", "codex", "claude-web", "chatgpt"];

// src/cli/merge.ts
async function readInput(path) {
  try {
    return JSON.parse(await readFile3(path, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${path}`, { cause: error });
    throw error;
  }
}
async function readStatsInput(path) {
  return parseStatsFile(await readInput(path));
}
function record(value) {
  return !!value && typeof value === "object";
}
function isDigest(f) {
  return record(f) && f.kind === "yearwoven.digest" && f.schemaVersion === 1 && Number.isInteger(f.year) && (f.profile === "cli" || f.profile === "web") && Array.isArray(f.statKeys) && f.statKeys.every((k) => typeof k === "string") && Array.isArray(f.samples) && f.samples.every((s) => record(s) && typeof s.month === "number" && Number.isInteger(s.month) && s.month >= 1 && s.month <= 12 && typeof s.source === "string" && sourceIds.some((id) => id === s.source) && typeof s.text === "string" && (s.project === void 0 || typeof s.project === "string")) && Array.isArray(f.projects) && f.projects.every((p) => record(p) && typeof p.label === "string" && Array.isArray(p.samples) && p.samples.every((t) => typeof t === "string"));
}
async function readMergeInput(path) {
  const file = await readInput(path);
  if (!record(file) || file.kind !== "yearwoven.digest") return parseStatsFile(file);
  if (!isDigest(file)) throw new Error("Invalid digest file " + path);
  return file;
}
async function merge2(args) {
  const files = await Promise.all(args.files.map(readMergeInput));
  const raw = merge(files);
  if ("kind" in raw) return saveDigest(raw, args.out);
  await saveStats(raw, args.out, "merge");
  const { sessions, agentRuns } = countSessions(raw);
  console.error(`Files merged: ${files.length}
Sessions: ${sessions}
Agent runs: ${agentRuns}
Warnings: ${raw.warnings.length}`);
}

// src/cli/serve.ts
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createReadStream as createReadStream2 } from "node:fs";
import { realpath as realpath2, stat as stat2 } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, join as join5, relative, sep } from "node:path";
import { pipeline } from "node:stream/promises";
var types = {
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2"
};
var headers = {
  "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store"
};
async function sendFile(root, url, head, res) {
  const missing = () => res.writeHead(404, headers).end();
  try {
    const path = decodeURIComponent(url.split("?")[0]);
    if (!path.startsWith("/") || path.startsWith("//") || /[\\:\0]/.test(path) || path.split("/").includes(".."))
      return missing();
    const file = await realpath2(join5(root, path === "/" ? "index.html" : path.slice(1)));
    const local = relative(root, file);
    if (local === ".." || local.startsWith(".." + sep) || isAbsolute(local)) return missing();
    const info = await stat2(file);
    if (!info.isFile()) return missing();
    res.writeHead(200, {
      ...headers,
      "Content-Type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": info.size
    });
    if (head) res.end();
    else await pipeline(createReadStream2(file), res);
  } catch (error) {
    if (!res.headersSent) missing();
    else res.destroy();
    if (process.env.YEARWOVEN_DEBUG === "1") console.error(error);
  }
}
async function serve(out, host, port) {
  const root = await realpath2(out);
  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...headers, Allow: "GET, HEAD" }).end();
      return;
    }
    void sendFile(root, req.url ?? "", req.method === "HEAD", res);
  });
  for (let candidate = port; ; candidate++) {
    try {
      server.listen(candidate, host);
      await once(server, "listening");
      break;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || candidate >= Math.min(port + 20, 65535))
        throw error;
    }
  }
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
  return { server, port: address.port, address: address.address };
}
function openBrowser(url) {
  const warn = () => console.error("Could not open a browser. Open the URL above manually.");
  try {
    const child = process.platform === "win32" ? spawn("cmd.exe", ["/c", "start", "", url], { stdio: "ignore" }) : spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], { stdio: "ignore" });
    child.once("error", warn);
    child.once("exit", (code) => {
      if (code !== 0) warn();
    });
    child.unref();
  } catch {
    warn();
  }
}
async function openStory(out, host, requested) {
  const { server, port, address } = await serve(out, host, requested);
  process.once("SIGINT", () => {
    server.close();
    server.closeAllConnections();
  });
  const network = address === "0.0.0.0";
  const name3 = network ? "localhost" : address.includes(":") ? `[${address}]` : address;
  const url = `http://${name3}:${port}`;
  console.log(url);
  if (network) console.error("The folder is reachable on your network.");
  if (network || address.startsWith("127.") || address === "::1") openBrowser(url);
}

// src/cli/build.ts
async function readYearbook(path) {
  const text = await readFile4(path, "utf8");
  let book;
  try {
    book = JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}`, { cause: error });
  }
  if (!book || typeof book !== "object" || !("kind" in book) || book.kind !== "yearwoven.yearbook" || !("schemaVersion" in book) || book.schemaVersion !== 1 || !("meta" in book) || !book.meta || typeof book.meta !== "object" || !("year" in book.meta) || !("stats" in book) || !book.stats || typeof book.stats !== "object" || !("bySource" in book.stats))
    throw new Error(`Expected a yearwoven.yearbook v1 file in ${path}`);
  return book;
}
async function fromStats(paths) {
  if (!paths.length) {
    paths = [collectPath((/* @__PURE__ */ new Date()).getFullYear())];
    console.error("Using default stats file: " + paths[0]);
  }
  const files = await Promise.all(paths.map(readStatsInput));
  const raw = mergeStatsFiles(files);
  const stats = derive(raw, defaultPricing);
  const sources2 = Object.keys(stats.coverage);
  const machines = new Set(files.map((file) => file.machine)).size;
  return {
    kind: "yearwoven.yearbook",
    schemaVersion: 1,
    stats,
    meta: {
      year: raw.year,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      sources: sources2,
      machines,
      tool: "yearwoven",
      coverage: stats.coverage,
      timeZone: raw.timeZone
    }
  };
}
async function render(book) {
  const viewer = import.meta.url.endsWith("/build.ts") ? new URL("../../dist/viewer.html", import.meta.url) : new URL("./viewer.html", import.meta.url);
  let template;
  try {
    template = await readFile4(viewer, "utf8");
  } catch (error) {
    if (error.code === "ENOENT")
      throw new Error("Missing viewer.html. Please run pnpm build", { cause: error });
    throw error;
  }
  const json = JSON.stringify(book).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029").replaceAll("__YEARBOOK__", "\\u005f_YEARBOOK__");
  const html = template.replace("__YEARBOOK__", () => json);
  if (html === template || html.includes("__YEARBOOK__"))
    throw new Error("Expected exactly one __YEARBOOK__ placeholder in viewer.html. Please run pnpm build");
  return html;
}
async function build({ stats, yearbook, out = "./yearwoven-out", open: open2, host, port }) {
  const book = yearbook ? await readYearbook(yearbook) : await fromStats(stats);
  const html = await render(book);
  const path = join6(out, "index.html");
  await mkdir3(out, { recursive: true });
  await writeFile2(path, html);
  console.error("Wrote " + path);
  console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.");
  if (open2) await openStory(out, host, port);
}

// src/cli/collect.ts
import { readFile as readFile5 } from "node:fs/promises";
import { homedir as homedir6 } from "node:os";
import { join as join7 } from "node:path";
async function needsCleanupTip(dir, builder) {
  try {
    const settings = JSON.parse(await readFile5(join7(dir, "settings.json"), "utf8"));
    return !(settings && typeof settings === "object" && "cleanupPeriodDays" in settings && typeof settings.cleanupPeriodDays === "number" && settings.cleanupPeriodDays > 365);
  } catch (error) {
    if (error.code !== "ENOENT") builder.warn("Could not read Claude Code settings");
    return true;
  }
}
async function collect(args) {
  const { year } = args;
  const claudeDir = args.claudeDir ?? join7(homedir6(), ".claude");
  const codexDir = args.codexDir ?? join7(homedir6(), ".codex");
  const builder = new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const labels = /* @__PURE__ */ new Map();
  const roots = args.noGit ? void 0 : await resolveProjectRoots([
    ...await claudeCodeCwds(claudeDir),
    ...await codexCwds(codexDir, year)
  ], labels);
  const options2 = (source3) => ({
    year,
    labels,
    onWarn: (message) => builder.warn(message),
    onCoverage: (coverage) => builder.setCoverage(source3, coverage),
    onProgress: (files) => console.error(`${source3}: ${files} files`)
  });
  for await (const event of claudeCodeEvents(claudeDir, options2("claude-code"))) builder.add(event);
  for await (const event of codexEvents(codexDir, options2("codex"))) builder.add(event);
  if (roots) {
    for await (const event of gitEvents(roots, args.gitEmails, options2("claude-code"))) builder.add(event);
  }
  const raw = builder.result();
  const tip = raw.coverage["claude-code"] && await needsCleanupTip(claudeDir, builder);
  const path = await saveStats(raw, args.out, "collect");
  const sources2 = Object.entries(raw.coverage);
  console.error("Sources: " + sources2.length);
  for (const [source3, dates] of sources2) {
    const transcript2 = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : "";
    console.error(`${source3}: ${dates.from} to ${dates.to}${transcript2}`);
  }
  const { sessions, agentRuns } = countSessions(raw);
  console.error("Sessions: " + sessions);
  console.error("Agent runs: " + agentRuns);
  console.error("Commits: " + Object.values(raw.projects).reduce((sum, p) => sum + p.commitKeys.length, 0));
  console.error("Warnings: " + raw.warnings.length);
  if (tip) console.error("Tip: Raise cleanupPeriodDays above 365 in Claude Code settings to keep a full year of transcripts.");
  return path;
}

// src/cli/index.ts
async function main(argv) {
  const args = parseArgs(argv);
  switch (args.command) {
    case "help":
      console.log(usage);
      return 0;
    case "collect": {
      if (args.imports.length) {
        console.error("imports arrive in a later version");
        return 2;
      }
      const path = await collect(args);
      if (args.thenBuild) await build({ ...buildDefaults, stats: [path], open: true });
      return 0;
    }
    case "build":
      await build(args);
      return 0;
    case "digest":
      await digest(args);
      return 0;
    case "merge":
      await merge2(args);
      return 0;
    default:
      console.error(`yearwoven ${args.command}: not implemented yet`);
      return 2;
  }
}
try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof UsageError) {
    console.error(error.message + "\n" + usage);
    process.exitCode = 2;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    console.error(process.env.YEARWOVEN_DEBUG === "1" ? error : "yearwoven: " + message.replace(/[\r\n]+/g, " "));
    process.exitCode = 1;
  }
}
