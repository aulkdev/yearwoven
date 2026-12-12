#!/usr/bin/env node

// src/cli/args.ts
var usage = `Usage:
  yearwoven
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]\u2026 [--import <zip|json>]\u2026 [--no-git]
  yearwoven merge <stats\u2026> [--out <file>]
  yearwoven digest [--profile cli|web] [--out <file>]
  yearwoven apply <enrichment.json> [--stats <file>] [--out <file>]
  yearwoven build [--yearbook <file> | --stats <file>] [--out <dir>] [--open] [--host 127.0.0.1] [--port 4173]`;
var UsageError = class extends Error {
};
var options = {
  collect: ["--year", "--out", "--claude-dir", "--codex-dir", "--git-email", "--import", "--no-git"],
  merge: ["--out"],
  digest: ["--profile", "--out"],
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
    if (flags.has(flag) && flag !== "--git-email" && flag !== "--import")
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
  switch (command) {
    case "collect": {
      const year = get("--year");
      if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError("Expected a four-digit year");
      return {
        command,
        out,
        year: year ? Number(year) : (/* @__PURE__ */ new Date()).getFullYear(),
        thenBuild: !argv.length,
        claudeDir: get("--claude-dir"),
        codexDir: get("--codex-dir"),
        noGit: flags.has("--no-git"),
        gitEmails: flags.get("--git-email") ?? [],
        imports: flags.get("--import") ?? []
      };
    }
    case "merge":
      if (!files.length) throw new UsageError("Expected at least one stats file");
      return { command, out, files };
    case "digest": {
      const profile = get("--profile");
      if (profile && profile !== "cli" && profile !== "web") throw new UsageError("Expected profile cli or web");
      return { command, out, profile };
    }
    case "apply":
      if (files.length !== 1) throw new UsageError("Expected one enrichment file");
      return { command, out, enrichment: files[0], stats: get("--stats") };
    case "build": {
      const yearbook = get("--yearbook");
      const stats = get("--stats");
      if (yearbook && stats) throw new UsageError("Choose either --yearbook or --stats");
      const port = get("--port") ?? "4173";
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError("Expected a port from 1 to 65535");
      return {
        command,
        out,
        yearbook,
        stats,
        open: flags.has("--open"),
        host: get("--host") ?? "127.0.0.1",
        port: Number(port)
      };
    }
  }
}

// src/cli/collect.ts
import { readFile as readFile3 } from "node:fs/promises";
import { homedir as homedir5 } from "node:os";
import { join as join4 } from "node:path";

// src/core/phrases.ts
var patterns = {
  thanks: /\b(?:thanks|thank\s+you|ty)\b/gi,
  please: /\b(?:please|pls)\b/gi,
  sorry: /\bsorry\b/gi,
  wait: /\bwait\b/gi,
  perfect: /\bperfect\b/gi,
  wtf: /\bwtf\b/gi,
  lgtm: /\blgtm\b/gi,
  again: /\bagain\b/gi
};
var phraseKeys = Object.keys(patterns);
function countPhrases(text) {
  const prose = text.split("```").filter((_, i) => i % 2 === 0).join(" ");
  const hits = {};
  for (const key of phraseKeys) {
    const count3 = prose.match(patterns[key])?.length;
    if (count3) hits[key] = count3;
  }
  return hits;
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
        const usage2 = raw.models[model] ??= { ...emptyTokens(), messages: 0 };
        usage2.messages++;
        if (!e.tokens) break;
        addTokens(usage2, e.tokens);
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
function countSessions(raw) {
  const runs = Object.values(raw.sessions);
  const sessions = runs.filter((s) => s.prompts > 0).length;
  return { sessions, agentRuns: runs.length - sessions };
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
    let record;
    try {
      record = JSON.parse(text);
    } catch {
      onBad(lineNo);
      continue;
    }
    yield record;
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
    const usage2 = message.usage;
    const tokens = isRow(usage2) ? {
      input: count(usage2.input_tokens),
      output: count(usage2.output_tokens),
      cacheWrite: count(usage2.cache_creation_input_tokens),
      cacheRead: count(usage2.cache_read_input_tokens)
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
function splitTokens(total, usage2) {
  const model = isRow(usage2) ? usage2 : {};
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
  const usage2 = isRow(cache.modelUsage) ? cache.modelUsage : {};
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
      yield { ...base, kind: "assistant", model, tokens: splitTokens(total, usage2[model]) };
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
  const usage2 = info.total_token_usage;
  const input = count2(usage2.input_tokens);
  const cacheRead = Math.min(input, count2(usage2.cached_input_tokens));
  const total = { input: input - cacheRead, cacheRead, output: count2(usage2.output_tokens), cacheWrite: 0 };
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
function createStatsFile(raw, tool) {
  const machine = createHash3("sha256").update(hostname()).digest("hex").slice(0, 8);
  return { kind: "yearwoven.stats", schemaVersion: 1, tool, machine, generatedAt: (/* @__PURE__ */ new Date()).toISOString(), raw };
}
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hasAggregates(raw) {
  return isRecord(raw) && Number.isInteger(raw.year) && typeof raw.timeZone === "string" && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings) && isRecord(raw.projects) && isRecord(raw.models) && isRecord(raw.tokensBySource) && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && isRecord(raw.days) && Object.values(raw.days).every((day) => isRecord(day) && typeof day.midnightPrompt === "boolean" && typeof day.slots === "string" && /^[0-9a-f]{24}$/i.test(day.slots)) && isRecord(raw.sessions) && Object.values(raw.sessions).every((s) => isRecord(s) && typeof s.minutes === "number");
}
async function readStatsFile(path) {
  const file = JSON.parse(await readFile2(path, "utf8"));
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
async function saveStats(raw, out, command) {
  const file = createStatsFile(raw, "yearwoven");
  const name3 = command === "collect" ? `stats.${file.machine}.json` : "stats.json";
  const path = out ?? join3(outputDir(raw.year), name3);
  await mkdir(dirname4(path), { recursive: true, mode: 448 });
  await writeStatsFile(path, file);
  return path;
}

// src/cli/collect.ts
async function needsCleanupTip(dir, builder) {
  try {
    const settings = JSON.parse(await readFile3(join4(dir, "settings.json"), "utf8"));
    return !(settings && typeof settings === "object" && "cleanupPeriodDays" in settings && typeof settings.cleanupPeriodDays === "number" && settings.cleanupPeriodDays > 365);
  } catch (error) {
    if (error.code !== "ENOENT") builder.warn("Could not read Claude Code settings");
    return true;
  }
}
async function collect(args) {
  const { year } = args;
  const claudeDir = args.claudeDir ?? join4(homedir5(), ".claude");
  const codexDir = args.codexDir ?? join4(homedir5(), ".codex");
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
  const sources = Object.entries(raw.coverage);
  console.error("Sources: " + sources.length);
  for (const [source3, dates] of sources) {
    const transcript = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : "";
    console.error(`${source3}: ${dates.from} to ${dates.to}${transcript}`);
  }
  const { sessions, agentRuns } = countSessions(raw);
  console.error("Sessions: " + sessions);
  console.error("Agent runs: " + agentRuns);
  console.error("Commits: " + Object.values(raw.projects).reduce((sum, p) => sum + p.commitKeys.length, 0));
  console.error("Warnings: " + raw.warnings.length);
  if (tip) console.error("Tip: Raise cleanupPeriodDays above 365 in Claude Code settings to keep a full year of transcripts.");
  return path;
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

// src/cli/merge.ts
async function readInput(path) {
  try {
    return await readStatsFile(path);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${path}`, { cause: error });
    throw error;
  }
}
async function merge(args) {
  const files = await Promise.all(args.files.map(readInput));
  const raw = mergeStatsFiles(files);
  await saveStats(raw, args.out, "merge");
  const { sessions, agentRuns } = countSessions(raw);
  console.error(`Files merged: ${files.length}
Sessions: ${sessions}
Agent runs: ${agentRuns}
Warnings: ${raw.warnings.length}`);
}

// src/cli/index.ts
async function main(argv) {
  const args = parseArgs(argv);
  switch (args.command) {
    case "help":
      console.log(usage);
      return 0;
    case "collect":
      if (args.imports.length) {
        console.error("imports arrive in a later version");
        return 2;
      }
      await collect(args);
      if (args.thenBuild) console.error("yearwoven build: not implemented yet");
      return 0;
    case "merge":
      await merge(args);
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
