#!/usr/bin/env node
/*!
# Third-party notices

## fflate

MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## entities

Copyright (c) Felix Böhm
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS,
EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## Fonts

[Bricolage Grotesque](src/viewer/fonts/bricolage/OFL.txt) and
[Geist Mono](src/viewer/fonts/geist/OFL.txt) ship under the SIL Open Font
License 1.1. The linked notices include the copyright holders and full license
texts. The viewer embeds both notices.
*/

// src/cli/apply.ts
import { mkdir as mkdir4, open as open3 } from "node:fs/promises";
import { homedir as homedir6 } from "node:os";
import { dirname as dirname7, join as join7 } from "node:path";

// src/core/copy.ts
var normal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
var compact = new Intl.NumberFormat("en-US", { notation: "compact" });
var date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
var number = (value) => (value >= 1e4 ? compact : normal).format(value);
var titles = [
  ["The Midnight Tinkerer", "The Night Shift Builder", "The Nocturnal Architect"],
  ["The Sunrise Sketcher", "The Early Commit", "The Dawn Patrol Engineer"],
  ["The Daylight Dabbler", "The Nine-to-Ship", "The Full-Time Collaborator"],
  ["The Evening Explorer", "The After-Hours Builder", "The Twilight Shipper"]
];
function fallbackTitle(s) {
  if (!s.hours.some(Boolean)) return "Year in numbers";
  const hour2 = s.peakHours[0];
  const row = hour2 < 5 ? 0 : hour2 < 9 ? 1 : hour2 < 18 ? 2 : 3;
  const col = s.activeDays < 60 ? 0 : s.activeDays < 150 ? 1 : 2;
  return titles[row][col] + (s.badges.some((b) => b.id === "bilingual") ? " (Claude + Codex edition)" : "");
}
function rapidLines(s, transcripts3) {
  const months = s.months.filter(Boolean).length;
  const lines2 = [
    { stat: "thanks", line: s.phrases.thanks && `You said thanks ${number(s.phrases.thanks)} times.` },
    { stat: "interrupts", line: transcripts3 && s.interrupts && `${number(s.interrupts)} changes of course.` },
    { stat: "toolCalls", line: transcripts3 && s.toolCalls && `${number(s.toolCalls)} tool calls.` },
    { stat: "prompts", line: s.prompts && `${number(s.prompts)} prompts sent.` },
    { stat: "sessions", line: s.sessions && `${number(s.sessions)} conversations started.` },
    { stat: "longestStreak", line: s.longestStreak.days && `${number(s.longestStreak.days)} ${s.longestStreak.days === 1 ? "day" : "days"} in a row.` },
    { stat: "months", line: months && `${months} ${months === 1 ? "month" : "months"} with activity.` },
    { stat: "hours", line: s.hours.some(Boolean) && `You sent prompts in ${s.hours.filter(Boolean).length} of the 24 hours.` },
    { stat: "commits", line: s.commits.count && copy.commits(s.commits.count) },
    { stat: "average", line: s.prompts && s.activeDays && `${number(s.prompts / s.activeDays)} prompts per active day.` }
  ];
  return lines2.filter((item) => typeof item.line === "string");
}
function rapidKicker(stat4) {
  switch (stat4) {
    case "thanks":
      return "Your AI felt very appreciated.";
    case "interrupts":
      return "A little \u201Cwait, actually\u2026\u201D goes a long way.";
    case "toolCalls":
      return "Your toolbox got a workout.";
    case "prompts":
      return "That send key earned a holiday.";
    case "sessions":
      return "Every chat started with a blank page.";
    case "longestStreak":
      return "You kept the conversation going.";
    case "months":
      return "One page of the calendar at a time.";
    case "hours":
      return "A little tour of the clock.";
    case "commits":
      return "Little snapshots of work in progress.";
    default:
      return "One more detail in the weave.";
  }
}
var moves = /* @__PURE__ */ new Map([
  ["edit", "editing files"],
  ["read", "reading code"],
  ["search", "searching"],
  ["shell", "running commands"],
  ["web", "browsing the web"],
  ["agent", "delegating to agents"],
  ["other", "other tools"],
  ["MCP tool", "using connected tools"]
]);
var sourceNames = { "claude-code": "Claude Code", codex: "Codex" };
var modelNames = /* @__PURE__ */ new Map([
  ["claude-opus", "Claude Opus"],
  ["claude-sonnet", "Claude Sonnet"],
  ["claude-haiku", "Claude Haiku"],
  ["claude-fable", "Claude Fable"],
  ["gpt-astra", "GPT Astra"],
  ["gpt-sol", "GPT Sol"],
  ["gpt", "GPT"],
  ["o", "OpenAI o-series"]
]);
var clockHour = (hour2) => number(hour2).padStart(2, "0");
var copy = {
  cover: "Your year with AI",
  showingUp: "Showing up",
  rhythm: "Your rhythm",
  eras: "Your eras",
  built: "What you built",
  bigOne: "The big one",
  rapidFire: "Rapid fire",
  crew: "Your crew",
  fuel: "Fuel",
  growth: "How you grew",
  badges: "Badges",
  title: "Your title",
  summary: "Your year in review",
  yourTop: "Your busiest times",
  topMoves: "Your top moves",
  topModels: "Your top models",
  topProjects: "Your top projects",
  topTopics: "Your top topics",
  share: (source5, share) => sourceNames[source5] + " " + Math.round(share * 100) + "%",
  moveLabel: (category) => moves.get(category) ?? "other tools",
  months: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
  weekdays: "Sun Mon Tue Wed Thu Fri Sat".split(" "),
  hour: (h) => clockHour(h) + ":00",
  emoji: "\u2728",
  model: (family) => modelNames.get(family) ?? "Other",
  category: "Other interests",
  mcp: "MCP tool",
  era: (i) => `Chapter ${number(i + 1)}`,
  localTopics: "Topics counted on this machine's data",
  coverage: (from, to, claude) => `Detailed data: ${date.format(new Date(from))} \u2013 ${date.format(new Date(to))}` + (claude ? " (Claude Code keeps 30 days)" : ""),
  projectCoverage: "Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)",
  projectEstimate: "\u2248 includes estimates from daily usage",
  year: (year) => new Intl.NumberFormat("en-US", { useGrouping: false }).format(year),
  sessions: (n) => `${number(n)} ${n === 1 ? "session" : "sessions"}`,
  days: (n) => `${number(n)} active ${n === 1 ? "day" : "days"}`,
  streak: (n) => `${number(n)}-day streak`,
  hours: (n) => n < 0.5 ? "Under an hour" : `About ${number(Math.round(n))} ${Math.round(n) === 1 ? "hour" : "hours"}`,
  peak: ([start, end]) => `${clockHour(start)}:00\u2013${clockHour(end)}:00`,
  move: (category, count4) => `Most-used move: ${moves.get(category) ?? "other tools"} \xB7 ${number(count4)} ${count4 === 1 ? "time" : "times"}`,
  projects: (n) => `${number(n)} ${n === 1 ? "project" : "projects"}`,
  commits: (n) => `${number(n)} ${n === 1 ? "commit" : "commits"}`,
  biggest: (d) => {
    const when = date.format(new Date(d.date));
    const prompts = number(d.prompts) + (d.prompts === 1 ? " prompt" : " prompts");
    return when === "Jan 1" ? `You opened the year with ${prompts} on Jan 1` : `${prompts} on ${when}`;
  },
  session: (minutes, lowerBound = false) => {
    const total = Math.round(minutes);
    const h = Math.floor(total / 60), m = total % 60;
    const parts = [h && number(h) + (h === 1 ? " hour" : " hours"), m && number(m) + (m === 1 ? " minute" : " minutes")];
    return `Your longest session: ${lowerBound && total ? "at least " : ""}${parts.filter(Boolean).join(" ") || "under a minute"}.`;
  },
  tokens: (n) => `${number(n)} tokens`,
  cost: ({ usd }) => `\u2248 ${copy.price(usd)} of compute at API list prices`,
  price: (usd) => {
    const price = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: usd >= 100 ? 0 : 2
    }).format(usd);
    return price;
  },
  growthLine: (s) => {
    const { early, late } = s.growth.sessionMinutes;
    if (!early && !late) {
      const { autonomy, interruptsPerSession } = s.growth;
      if (autonomy.early || autonomy.late)
        return `Tool calls per prompt went from ${number(autonomy.early)} to ${number(autonomy.late)}.`;
      return `Interruptions per session went from ${number(interruptsPerSession.early)} to ${number(interruptsPerSession.late)}.`;
    }
    return `Average session length went from ${number(early)} to ${number(late)} minutes.`;
  },
  why: (s) => s.hours.some(Boolean) ? `Your busiest stretch was ${copy.peak(s.peakHours)}.` : `You showed up on ${number(s.activeDays)} days.`
};
function interpolate(line, values, stat4) {
  if (new RegExp("\\p{N}", "u").test(line)) return "";
  let used = false;
  let valid2 = true;
  const text2 = line.replace(/\{([^{}]+)\}/g, (_, key2) => {
    const name3 = key2 === "stat" && stat4 ? stat4 : key2;
    const value = values.get(name3);
    if (value === void 0 || stat4 !== void 0 && stat4 !== name3) {
      valid2 = false;
      return "";
    }
    used = true;
    return number(value);
  });
  return valid2 && (stat4 === void 0 || used) && !/[{}]/.test(text2) ? text2 : "";
}

// node_modules/.pnpm/entities@6.0.1/node_modules/entities/dist/esm/generated/decode-data-html.js
var htmlDecodeTree = /* @__PURE__ */ new Uint16Array(
  // prettier-ignore
  /* @__PURE__ */ '\u1D41<\xD5\u0131\u028A\u049D\u057B\u05D0\u0675\u06DE\u07A2\u07D6\u080F\u0A4A\u0A91\u0DA1\u0E6D\u0F09\u0F26\u10CA\u1228\u12E1\u1415\u149D\u14C3\u14DF\u1525\0\0\0\0\0\0\u156B\u16CD\u198D\u1C12\u1DDD\u1F7E\u2060\u21B0\u228D\u23C0\u23FB\u2442\u2824\u2912\u2D08\u2E48\u2FCE\u3016\u32BA\u3639\u37AC\u38FE\u3A28\u3A71\u3AE0\u3B2E\u0800EMabcfglmnoprstu\\bfms\x7F\x84\x8B\x90\x95\x98\xA6\xB3\xB9\xC8\xCFlig\u803B\xC6\u40C6P\u803B&\u4026cute\u803B\xC1\u40C1reve;\u4102\u0100iyx}rc\u803B\xC2\u40C2;\u4410r;\uC000\u{1D504}rave\u803B\xC0\u40C0pha;\u4391acr;\u4100d;\u6A53\u0100gp\x9D\xA1on;\u4104f;\uC000\u{1D538}plyFunction;\u6061ing\u803B\xC5\u40C5\u0100cs\xBE\xC3r;\uC000\u{1D49C}ign;\u6254ilde\u803B\xC3\u40C3ml\u803B\xC4\u40C4\u0400aceforsu\xE5\xFB\xFE\u0117\u011C\u0122\u0127\u012A\u0100cr\xEA\xF2kslash;\u6216\u0176\xF6\xF8;\u6AE7ed;\u6306y;\u4411\u0180crt\u0105\u010B\u0114ause;\u6235noullis;\u612Ca;\u4392r;\uC000\u{1D505}pf;\uC000\u{1D539}eve;\u42D8c\xF2\u0113mpeq;\u624E\u0700HOacdefhilorsu\u014D\u0151\u0156\u0180\u019E\u01A2\u01B5\u01B7\u01BA\u01DC\u0215\u0273\u0278\u027Ecy;\u4427PY\u803B\xA9\u40A9\u0180cpy\u015D\u0162\u017Aute;\u4106\u0100;i\u0167\u0168\u62D2talDifferentialD;\u6145leys;\u612D\u0200aeio\u0189\u018E\u0194\u0198ron;\u410Cdil\u803B\xC7\u40C7rc;\u4108nint;\u6230ot;\u410A\u0100dn\u01A7\u01ADilla;\u40B8terDot;\u40B7\xF2\u017Fi;\u43A7rcle\u0200DMPT\u01C7\u01CB\u01D1\u01D6ot;\u6299inus;\u6296lus;\u6295imes;\u6297o\u0100cs\u01E2\u01F8kwiseContourIntegral;\u6232eCurly\u0100DQ\u0203\u020FoubleQuote;\u601Duote;\u6019\u0200lnpu\u021E\u0228\u0247\u0255on\u0100;e\u0225\u0226\u6237;\u6A74\u0180git\u022F\u0236\u023Aruent;\u6261nt;\u622FourIntegral;\u622E\u0100fr\u024C\u024E;\u6102oduct;\u6210nterClockwiseContourIntegral;\u6233oss;\u6A2Fcr;\uC000\u{1D49E}p\u0100;C\u0284\u0285\u62D3ap;\u624D\u0580DJSZacefios\u02A0\u02AC\u02B0\u02B4\u02B8\u02CB\u02D7\u02E1\u02E6\u0333\u048D\u0100;o\u0179\u02A5trahd;\u6911cy;\u4402cy;\u4405cy;\u440F\u0180grs\u02BF\u02C4\u02C7ger;\u6021r;\u61A1hv;\u6AE4\u0100ay\u02D0\u02D5ron;\u410E;\u4414l\u0100;t\u02DD\u02DE\u6207a;\u4394r;\uC000\u{1D507}\u0100af\u02EB\u0327\u0100cm\u02F0\u0322ritical\u0200ADGT\u0300\u0306\u0316\u031Ccute;\u40B4o\u0174\u030B\u030D;\u42D9bleAcute;\u42DDrave;\u4060ilde;\u42DCond;\u62C4ferentialD;\u6146\u0470\u033D\0\0\0\u0342\u0354\0\u0405f;\uC000\u{1D53B}\u0180;DE\u0348\u0349\u034D\u40A8ot;\u60DCqual;\u6250ble\u0300CDLRUV\u0363\u0372\u0382\u03CF\u03E2\u03F8ontourIntegra\xEC\u0239o\u0274\u0379\0\0\u037B\xBB\u0349nArrow;\u61D3\u0100eo\u0387\u03A4ft\u0180ART\u0390\u0396\u03A1rrow;\u61D0ightArrow;\u61D4e\xE5\u02CAng\u0100LR\u03AB\u03C4eft\u0100AR\u03B3\u03B9rrow;\u67F8ightArrow;\u67FAightArrow;\u67F9ight\u0100AT\u03D8\u03DErrow;\u61D2ee;\u62A8p\u0241\u03E9\0\0\u03EFrrow;\u61D1ownArrow;\u61D5erticalBar;\u6225n\u0300ABLRTa\u0412\u042A\u0430\u045E\u047F\u037Crrow\u0180;BU\u041D\u041E\u0422\u6193ar;\u6913pArrow;\u61F5reve;\u4311eft\u02D2\u043A\0\u0446\0\u0450ightVector;\u6950eeVector;\u695Eector\u0100;B\u0459\u045A\u61BDar;\u6956ight\u01D4\u0467\0\u0471eeVector;\u695Fector\u0100;B\u047A\u047B\u61C1ar;\u6957ee\u0100;A\u0486\u0487\u62A4rrow;\u61A7\u0100ct\u0492\u0497r;\uC000\u{1D49F}rok;\u4110\u0800NTacdfglmopqstux\u04BD\u04C0\u04C4\u04CB\u04DE\u04E2\u04E7\u04EE\u04F5\u0521\u052F\u0536\u0552\u055D\u0560\u0565G;\u414AH\u803B\xD0\u40D0cute\u803B\xC9\u40C9\u0180aiy\u04D2\u04D7\u04DCron;\u411Arc\u803B\xCA\u40CA;\u442Dot;\u4116r;\uC000\u{1D508}rave\u803B\xC8\u40C8ement;\u6208\u0100ap\u04FA\u04FEcr;\u4112ty\u0253\u0506\0\0\u0512mallSquare;\u65FBerySmallSquare;\u65AB\u0100gp\u0526\u052Aon;\u4118f;\uC000\u{1D53C}silon;\u4395u\u0100ai\u053C\u0549l\u0100;T\u0542\u0543\u6A75ilde;\u6242librium;\u61CC\u0100ci\u0557\u055Ar;\u6130m;\u6A73a;\u4397ml\u803B\xCB\u40CB\u0100ip\u056A\u056Fsts;\u6203onentialE;\u6147\u0280cfios\u0585\u0588\u058D\u05B2\u05CCy;\u4424r;\uC000\u{1D509}lled\u0253\u0597\0\0\u05A3mallSquare;\u65FCerySmallSquare;\u65AA\u0370\u05BA\0\u05BF\0\0\u05C4f;\uC000\u{1D53D}All;\u6200riertrf;\u6131c\xF2\u05CB\u0600JTabcdfgorst\u05E8\u05EC\u05EF\u05FA\u0600\u0612\u0616\u061B\u061D\u0623\u066C\u0672cy;\u4403\u803B>\u403Emma\u0100;d\u05F7\u05F8\u4393;\u43DCreve;\u411E\u0180eiy\u0607\u060C\u0610dil;\u4122rc;\u411C;\u4413ot;\u4120r;\uC000\u{1D50A};\u62D9pf;\uC000\u{1D53E}eater\u0300EFGLST\u0635\u0644\u064E\u0656\u065B\u0666qual\u0100;L\u063E\u063F\u6265ess;\u62DBullEqual;\u6267reater;\u6AA2ess;\u6277lantEqual;\u6A7Eilde;\u6273cr;\uC000\u{1D4A2};\u626B\u0400Aacfiosu\u0685\u068B\u0696\u069B\u069E\u06AA\u06BE\u06CARDcy;\u442A\u0100ct\u0690\u0694ek;\u42C7;\u405Eirc;\u4124r;\u610ClbertSpace;\u610B\u01F0\u06AF\0\u06B2f;\u610DizontalLine;\u6500\u0100ct\u06C3\u06C5\xF2\u06A9rok;\u4126mp\u0144\u06D0\u06D8ownHum\xF0\u012Fqual;\u624F\u0700EJOacdfgmnostu\u06FA\u06FE\u0703\u0707\u070E\u071A\u071E\u0721\u0728\u0744\u0778\u078B\u078F\u0795cy;\u4415lig;\u4132cy;\u4401cute\u803B\xCD\u40CD\u0100iy\u0713\u0718rc\u803B\xCE\u40CE;\u4418ot;\u4130r;\u6111rave\u803B\xCC\u40CC\u0180;ap\u0720\u072F\u073F\u0100cg\u0734\u0737r;\u412AinaryI;\u6148lie\xF3\u03DD\u01F4\u0749\0\u0762\u0100;e\u074D\u074E\u622C\u0100gr\u0753\u0758ral;\u622Bsection;\u62C2isible\u0100CT\u076C\u0772omma;\u6063imes;\u6062\u0180gpt\u077F\u0783\u0788on;\u412Ef;\uC000\u{1D540}a;\u4399cr;\u6110ilde;\u4128\u01EB\u079A\0\u079Ecy;\u4406l\u803B\xCF\u40CF\u0280cfosu\u07AC\u07B7\u07BC\u07C2\u07D0\u0100iy\u07B1\u07B5rc;\u4134;\u4419r;\uC000\u{1D50D}pf;\uC000\u{1D541}\u01E3\u07C7\0\u07CCr;\uC000\u{1D4A5}rcy;\u4408kcy;\u4404\u0380HJacfos\u07E4\u07E8\u07EC\u07F1\u07FD\u0802\u0808cy;\u4425cy;\u440Cppa;\u439A\u0100ey\u07F6\u07FBdil;\u4136;\u441Ar;\uC000\u{1D50E}pf;\uC000\u{1D542}cr;\uC000\u{1D4A6}\u0580JTaceflmost\u0825\u0829\u082C\u0850\u0863\u09B3\u09B8\u09C7\u09CD\u0A37\u0A47cy;\u4409\u803B<\u403C\u0280cmnpr\u0837\u083C\u0841\u0844\u084Dute;\u4139bda;\u439Bg;\u67EAlacetrf;\u6112r;\u619E\u0180aey\u0857\u085C\u0861ron;\u413Ddil;\u413B;\u441B\u0100fs\u0868\u0970t\u0500ACDFRTUVar\u087E\u08A9\u08B1\u08E0\u08E6\u08FC\u092F\u095B\u0390\u096A\u0100nr\u0883\u088FgleBracket;\u67E8row\u0180;BR\u0899\u089A\u089E\u6190ar;\u61E4ightArrow;\u61C6eiling;\u6308o\u01F5\u08B7\0\u08C3bleBracket;\u67E6n\u01D4\u08C8\0\u08D2eeVector;\u6961ector\u0100;B\u08DB\u08DC\u61C3ar;\u6959loor;\u630Aight\u0100AV\u08EF\u08F5rrow;\u6194ector;\u694E\u0100er\u0901\u0917e\u0180;AV\u0909\u090A\u0910\u62A3rrow;\u61A4ector;\u695Aiangle\u0180;BE\u0924\u0925\u0929\u62B2ar;\u69CFqual;\u62B4p\u0180DTV\u0937\u0942\u094CownVector;\u6951eeVector;\u6960ector\u0100;B\u0956\u0957\u61BFar;\u6958ector\u0100;B\u0965\u0966\u61BCar;\u6952ight\xE1\u039Cs\u0300EFGLST\u097E\u098B\u0995\u099D\u09A2\u09ADqualGreater;\u62DAullEqual;\u6266reater;\u6276ess;\u6AA1lantEqual;\u6A7Dilde;\u6272r;\uC000\u{1D50F}\u0100;e\u09BD\u09BE\u62D8ftarrow;\u61DAidot;\u413F\u0180npw\u09D4\u0A16\u0A1Bg\u0200LRlr\u09DE\u09F7\u0A02\u0A10eft\u0100AR\u09E6\u09ECrrow;\u67F5ightArrow;\u67F7ightArrow;\u67F6eft\u0100ar\u03B3\u0A0Aight\xE1\u03BFight\xE1\u03CAf;\uC000\u{1D543}er\u0100LR\u0A22\u0A2CeftArrow;\u6199ightArrow;\u6198\u0180cht\u0A3E\u0A40\u0A42\xF2\u084C;\u61B0rok;\u4141;\u626A\u0400acefiosu\u0A5A\u0A5D\u0A60\u0A77\u0A7C\u0A85\u0A8B\u0A8Ep;\u6905y;\u441C\u0100dl\u0A65\u0A6FiumSpace;\u605Flintrf;\u6133r;\uC000\u{1D510}nusPlus;\u6213pf;\uC000\u{1D544}c\xF2\u0A76;\u439C\u0480Jacefostu\u0AA3\u0AA7\u0AAD\u0AC0\u0B14\u0B19\u0D91\u0D97\u0D9Ecy;\u440Acute;\u4143\u0180aey\u0AB4\u0AB9\u0ABEron;\u4147dil;\u4145;\u441D\u0180gsw\u0AC7\u0AF0\u0B0Eative\u0180MTV\u0AD3\u0ADF\u0AE8ediumSpace;\u600Bhi\u0100cn\u0AE6\u0AD8\xEB\u0AD9eryThi\xEE\u0AD9ted\u0100GL\u0AF8\u0B06reaterGreate\xF2\u0673essLes\xF3\u0A48Line;\u400Ar;\uC000\u{1D511}\u0200Bnpt\u0B22\u0B28\u0B37\u0B3Areak;\u6060BreakingSpace;\u40A0f;\u6115\u0680;CDEGHLNPRSTV\u0B55\u0B56\u0B6A\u0B7C\u0BA1\u0BEB\u0C04\u0C5E\u0C84\u0CA6\u0CD8\u0D61\u0D85\u6AEC\u0100ou\u0B5B\u0B64ngruent;\u6262pCap;\u626DoubleVerticalBar;\u6226\u0180lqx\u0B83\u0B8A\u0B9Bement;\u6209ual\u0100;T\u0B92\u0B93\u6260ilde;\uC000\u2242\u0338ists;\u6204reater\u0380;EFGLST\u0BB6\u0BB7\u0BBD\u0BC9\u0BD3\u0BD8\u0BE5\u626Fqual;\u6271ullEqual;\uC000\u2267\u0338reater;\uC000\u226B\u0338ess;\u6279lantEqual;\uC000\u2A7E\u0338ilde;\u6275ump\u0144\u0BF2\u0BFDownHump;\uC000\u224E\u0338qual;\uC000\u224F\u0338e\u0100fs\u0C0A\u0C27tTriangle\u0180;BE\u0C1A\u0C1B\u0C21\u62EAar;\uC000\u29CF\u0338qual;\u62ECs\u0300;EGLST\u0C35\u0C36\u0C3C\u0C44\u0C4B\u0C58\u626Equal;\u6270reater;\u6278ess;\uC000\u226A\u0338lantEqual;\uC000\u2A7D\u0338ilde;\u6274ested\u0100GL\u0C68\u0C79reaterGreater;\uC000\u2AA2\u0338essLess;\uC000\u2AA1\u0338recedes\u0180;ES\u0C92\u0C93\u0C9B\u6280qual;\uC000\u2AAF\u0338lantEqual;\u62E0\u0100ei\u0CAB\u0CB9verseElement;\u620CghtTriangle\u0180;BE\u0CCB\u0CCC\u0CD2\u62EBar;\uC000\u29D0\u0338qual;\u62ED\u0100qu\u0CDD\u0D0CuareSu\u0100bp\u0CE8\u0CF9set\u0100;E\u0CF0\u0CF3\uC000\u228F\u0338qual;\u62E2erset\u0100;E\u0D03\u0D06\uC000\u2290\u0338qual;\u62E3\u0180bcp\u0D13\u0D24\u0D4Eset\u0100;E\u0D1B\u0D1E\uC000\u2282\u20D2qual;\u6288ceeds\u0200;EST\u0D32\u0D33\u0D3B\u0D46\u6281qual;\uC000\u2AB0\u0338lantEqual;\u62E1ilde;\uC000\u227F\u0338erset\u0100;E\u0D58\u0D5B\uC000\u2283\u20D2qual;\u6289ilde\u0200;EFT\u0D6E\u0D6F\u0D75\u0D7F\u6241qual;\u6244ullEqual;\u6247ilde;\u6249erticalBar;\u6224cr;\uC000\u{1D4A9}ilde\u803B\xD1\u40D1;\u439D\u0700Eacdfgmoprstuv\u0DBD\u0DC2\u0DC9\u0DD5\u0DDB\u0DE0\u0DE7\u0DFC\u0E02\u0E20\u0E22\u0E32\u0E3F\u0E44lig;\u4152cute\u803B\xD3\u40D3\u0100iy\u0DCE\u0DD3rc\u803B\xD4\u40D4;\u441Eblac;\u4150r;\uC000\u{1D512}rave\u803B\xD2\u40D2\u0180aei\u0DEE\u0DF2\u0DF6cr;\u414Cga;\u43A9cron;\u439Fpf;\uC000\u{1D546}enCurly\u0100DQ\u0E0E\u0E1AoubleQuote;\u601Cuote;\u6018;\u6A54\u0100cl\u0E27\u0E2Cr;\uC000\u{1D4AA}ash\u803B\xD8\u40D8i\u016C\u0E37\u0E3Cde\u803B\xD5\u40D5es;\u6A37ml\u803B\xD6\u40D6er\u0100BP\u0E4B\u0E60\u0100ar\u0E50\u0E53r;\u603Eac\u0100ek\u0E5A\u0E5C;\u63DEet;\u63B4arenthesis;\u63DC\u0480acfhilors\u0E7F\u0E87\u0E8A\u0E8F\u0E92\u0E94\u0E9D\u0EB0\u0EFCrtialD;\u6202y;\u441Fr;\uC000\u{1D513}i;\u43A6;\u43A0usMinus;\u40B1\u0100ip\u0EA2\u0EADncareplan\xE5\u069Df;\u6119\u0200;eio\u0EB9\u0EBA\u0EE0\u0EE4\u6ABBcedes\u0200;EST\u0EC8\u0EC9\u0ECF\u0EDA\u627Aqual;\u6AAFlantEqual;\u627Cilde;\u627Eme;\u6033\u0100dp\u0EE9\u0EEEuct;\u620Fortion\u0100;a\u0225\u0EF9l;\u621D\u0100ci\u0F01\u0F06r;\uC000\u{1D4AB};\u43A8\u0200Ufos\u0F11\u0F16\u0F1B\u0F1FOT\u803B"\u4022r;\uC000\u{1D514}pf;\u611Acr;\uC000\u{1D4AC}\u0600BEacefhiorsu\u0F3E\u0F43\u0F47\u0F60\u0F73\u0FA7\u0FAA\u0FAD\u1096\u10A9\u10B4\u10BEarr;\u6910G\u803B\xAE\u40AE\u0180cnr\u0F4E\u0F53\u0F56ute;\u4154g;\u67EBr\u0100;t\u0F5C\u0F5D\u61A0l;\u6916\u0180aey\u0F67\u0F6C\u0F71ron;\u4158dil;\u4156;\u4420\u0100;v\u0F78\u0F79\u611Cerse\u0100EU\u0F82\u0F99\u0100lq\u0F87\u0F8Eement;\u620Builibrium;\u61CBpEquilibrium;\u696Fr\xBB\u0F79o;\u43A1ght\u0400ACDFTUVa\u0FC1\u0FEB\u0FF3\u1022\u1028\u105B\u1087\u03D8\u0100nr\u0FC6\u0FD2gleBracket;\u67E9row\u0180;BL\u0FDC\u0FDD\u0FE1\u6192ar;\u61E5eftArrow;\u61C4eiling;\u6309o\u01F5\u0FF9\0\u1005bleBracket;\u67E7n\u01D4\u100A\0\u1014eeVector;\u695Dector\u0100;B\u101D\u101E\u61C2ar;\u6955loor;\u630B\u0100er\u102D\u1043e\u0180;AV\u1035\u1036\u103C\u62A2rrow;\u61A6ector;\u695Biangle\u0180;BE\u1050\u1051\u1055\u62B3ar;\u69D0qual;\u62B5p\u0180DTV\u1063\u106E\u1078ownVector;\u694FeeVector;\u695Cector\u0100;B\u1082\u1083\u61BEar;\u6954ector\u0100;B\u1091\u1092\u61C0ar;\u6953\u0100pu\u109B\u109Ef;\u611DndImplies;\u6970ightarrow;\u61DB\u0100ch\u10B9\u10BCr;\u611B;\u61B1leDelayed;\u69F4\u0680HOacfhimoqstu\u10E4\u10F1\u10F7\u10FD\u1119\u111E\u1151\u1156\u1161\u1167\u11B5\u11BB\u11BF\u0100Cc\u10E9\u10EEHcy;\u4429y;\u4428FTcy;\u442Ccute;\u415A\u0280;aeiy\u1108\u1109\u110E\u1113\u1117\u6ABCron;\u4160dil;\u415Erc;\u415C;\u4421r;\uC000\u{1D516}ort\u0200DLRU\u112A\u1134\u113E\u1149ownArrow\xBB\u041EeftArrow\xBB\u089AightArrow\xBB\u0FDDpArrow;\u6191gma;\u43A3allCircle;\u6218pf;\uC000\u{1D54A}\u0272\u116D\0\0\u1170t;\u621Aare\u0200;ISU\u117B\u117C\u1189\u11AF\u65A1ntersection;\u6293u\u0100bp\u118F\u119Eset\u0100;E\u1197\u1198\u628Fqual;\u6291erset\u0100;E\u11A8\u11A9\u6290qual;\u6292nion;\u6294cr;\uC000\u{1D4AE}ar;\u62C6\u0200bcmp\u11C8\u11DB\u1209\u120B\u0100;s\u11CD\u11CE\u62D0et\u0100;E\u11CD\u11D5qual;\u6286\u0100ch\u11E0\u1205eeds\u0200;EST\u11ED\u11EE\u11F4\u11FF\u627Bqual;\u6AB0lantEqual;\u627Dilde;\u627FTh\xE1\u0F8C;\u6211\u0180;es\u1212\u1213\u1223\u62D1rset\u0100;E\u121C\u121D\u6283qual;\u6287et\xBB\u1213\u0580HRSacfhiors\u123E\u1244\u1249\u1255\u125E\u1271\u1276\u129F\u12C2\u12C8\u12D1ORN\u803B\xDE\u40DEADE;\u6122\u0100Hc\u124E\u1252cy;\u440By;\u4426\u0100bu\u125A\u125C;\u4009;\u43A4\u0180aey\u1265\u126A\u126Fron;\u4164dil;\u4162;\u4422r;\uC000\u{1D517}\u0100ei\u127B\u1289\u01F2\u1280\0\u1287efore;\u6234a;\u4398\u0100cn\u128E\u1298kSpace;\uC000\u205F\u200ASpace;\u6009lde\u0200;EFT\u12AB\u12AC\u12B2\u12BC\u623Cqual;\u6243ullEqual;\u6245ilde;\u6248pf;\uC000\u{1D54B}ipleDot;\u60DB\u0100ct\u12D6\u12DBr;\uC000\u{1D4AF}rok;\u4166\u0AE1\u12F7\u130E\u131A\u1326\0\u132C\u1331\0\0\0\0\0\u1338\u133D\u1377\u1385\0\u13FF\u1404\u140A\u1410\u0100cr\u12FB\u1301ute\u803B\xDA\u40DAr\u0100;o\u1307\u1308\u619Fcir;\u6949r\u01E3\u1313\0\u1316y;\u440Eve;\u416C\u0100iy\u131E\u1323rc\u803B\xDB\u40DB;\u4423blac;\u4170r;\uC000\u{1D518}rave\u803B\xD9\u40D9acr;\u416A\u0100di\u1341\u1369er\u0100BP\u1348\u135D\u0100ar\u134D\u1350r;\u405Fac\u0100ek\u1357\u1359;\u63DFet;\u63B5arenthesis;\u63DDon\u0100;P\u1370\u1371\u62C3lus;\u628E\u0100gp\u137B\u137Fon;\u4172f;\uC000\u{1D54C}\u0400ADETadps\u1395\u13AE\u13B8\u13C4\u03E8\u13D2\u13D7\u13F3rrow\u0180;BD\u1150\u13A0\u13A4ar;\u6912ownArrow;\u61C5ownArrow;\u6195quilibrium;\u696Eee\u0100;A\u13CB\u13CC\u62A5rrow;\u61A5own\xE1\u03F3er\u0100LR\u13DE\u13E8eftArrow;\u6196ightArrow;\u6197i\u0100;l\u13F9\u13FA\u43D2on;\u43A5ing;\u416Ecr;\uC000\u{1D4B0}ilde;\u4168ml\u803B\xDC\u40DC\u0480Dbcdefosv\u1427\u142C\u1430\u1433\u143E\u1485\u148A\u1490\u1496ash;\u62ABar;\u6AEBy;\u4412ash\u0100;l\u143B\u143C\u62A9;\u6AE6\u0100er\u1443\u1445;\u62C1\u0180bty\u144C\u1450\u147Aar;\u6016\u0100;i\u144F\u1455cal\u0200BLST\u1461\u1465\u146A\u1474ar;\u6223ine;\u407Ceparator;\u6758ilde;\u6240ThinSpace;\u600Ar;\uC000\u{1D519}pf;\uC000\u{1D54D}cr;\uC000\u{1D4B1}dash;\u62AA\u0280cefos\u14A7\u14AC\u14B1\u14B6\u14BCirc;\u4174dge;\u62C0r;\uC000\u{1D51A}pf;\uC000\u{1D54E}cr;\uC000\u{1D4B2}\u0200fios\u14CB\u14D0\u14D2\u14D8r;\uC000\u{1D51B};\u439Epf;\uC000\u{1D54F}cr;\uC000\u{1D4B3}\u0480AIUacfosu\u14F1\u14F5\u14F9\u14FD\u1504\u150F\u1514\u151A\u1520cy;\u442Fcy;\u4407cy;\u442Ecute\u803B\xDD\u40DD\u0100iy\u1509\u150Drc;\u4176;\u442Br;\uC000\u{1D51C}pf;\uC000\u{1D550}cr;\uC000\u{1D4B4}ml;\u4178\u0400Hacdefos\u1535\u1539\u153F\u154B\u154F\u155D\u1560\u1564cy;\u4416cute;\u4179\u0100ay\u1544\u1549ron;\u417D;\u4417ot;\u417B\u01F2\u1554\0\u155BoWidt\xE8\u0AD9a;\u4396r;\u6128pf;\u6124cr;\uC000\u{1D4B5}\u0BE1\u1583\u158A\u1590\0\u15B0\u15B6\u15BF\0\0\0\0\u15C6\u15DB\u15EB\u165F\u166D\0\u1695\u169B\u16B2\u16B9\0\u16BEcute\u803B\xE1\u40E1reve;\u4103\u0300;Ediuy\u159C\u159D\u15A1\u15A3\u15A8\u15AD\u623E;\uC000\u223E\u0333;\u623Frc\u803B\xE2\u40E2te\u80BB\xB4\u0306;\u4430lig\u803B\xE6\u40E6\u0100;r\xB2\u15BA;\uC000\u{1D51E}rave\u803B\xE0\u40E0\u0100ep\u15CA\u15D6\u0100fp\u15CF\u15D4sym;\u6135\xE8\u15D3ha;\u43B1\u0100ap\u15DFc\u0100cl\u15E4\u15E7r;\u4101g;\u6A3F\u0264\u15F0\0\0\u160A\u0280;adsv\u15FA\u15FB\u15FF\u1601\u1607\u6227nd;\u6A55;\u6A5Clope;\u6A58;\u6A5A\u0380;elmrsz\u1618\u1619\u161B\u161E\u163F\u164F\u1659\u6220;\u69A4e\xBB\u1619sd\u0100;a\u1625\u1626\u6221\u0461\u1630\u1632\u1634\u1636\u1638\u163A\u163C\u163E;\u69A8;\u69A9;\u69AA;\u69AB;\u69AC;\u69AD;\u69AE;\u69AFt\u0100;v\u1645\u1646\u621Fb\u0100;d\u164C\u164D\u62BE;\u699D\u0100pt\u1654\u1657h;\u6222\xBB\xB9arr;\u637C\u0100gp\u1663\u1667on;\u4105f;\uC000\u{1D552}\u0380;Eaeiop\u12C1\u167B\u167D\u1682\u1684\u1687\u168A;\u6A70cir;\u6A6F;\u624Ad;\u624Bs;\u4027rox\u0100;e\u12C1\u1692\xF1\u1683ing\u803B\xE5\u40E5\u0180cty\u16A1\u16A6\u16A8r;\uC000\u{1D4B6};\u402Amp\u0100;e\u12C1\u16AF\xF1\u0288ilde\u803B\xE3\u40E3ml\u803B\xE4\u40E4\u0100ci\u16C2\u16C8onin\xF4\u0272nt;\u6A11\u0800Nabcdefiklnoprsu\u16ED\u16F1\u1730\u173C\u1743\u1748\u1778\u177D\u17E0\u17E6\u1839\u1850\u170D\u193D\u1948\u1970ot;\u6AED\u0100cr\u16F6\u171Ek\u0200ceps\u1700\u1705\u170D\u1713ong;\u624Cpsilon;\u43F6rime;\u6035im\u0100;e\u171A\u171B\u623Dq;\u62CD\u0176\u1722\u1726ee;\u62BDed\u0100;g\u172C\u172D\u6305e\xBB\u172Drk\u0100;t\u135C\u1737brk;\u63B6\u0100oy\u1701\u1741;\u4431quo;\u601E\u0280cmprt\u1753\u175B\u1761\u1764\u1768aus\u0100;e\u010A\u0109ptyv;\u69B0s\xE9\u170Cno\xF5\u0113\u0180ahw\u176F\u1771\u1773;\u43B2;\u6136een;\u626Cr;\uC000\u{1D51F}g\u0380costuvw\u178D\u179D\u17B3\u17C1\u17D5\u17DB\u17DE\u0180aiu\u1794\u1796\u179A\xF0\u0760rc;\u65EFp\xBB\u1371\u0180dpt\u17A4\u17A8\u17ADot;\u6A00lus;\u6A01imes;\u6A02\u0271\u17B9\0\0\u17BEcup;\u6A06ar;\u6605riangle\u0100du\u17CD\u17D2own;\u65BDp;\u65B3plus;\u6A04e\xE5\u1444\xE5\u14ADarow;\u690D\u0180ako\u17ED\u1826\u1835\u0100cn\u17F2\u1823k\u0180lst\u17FA\u05AB\u1802ozenge;\u69EBriangle\u0200;dlr\u1812\u1813\u1818\u181D\u65B4own;\u65BEeft;\u65C2ight;\u65B8k;\u6423\u01B1\u182B\0\u1833\u01B2\u182F\0\u1831;\u6592;\u65914;\u6593ck;\u6588\u0100eo\u183E\u184D\u0100;q\u1843\u1846\uC000=\u20E5uiv;\uC000\u2261\u20E5t;\u6310\u0200ptwx\u1859\u185E\u1867\u186Cf;\uC000\u{1D553}\u0100;t\u13CB\u1863om\xBB\u13CCtie;\u62C8\u0600DHUVbdhmptuv\u1885\u1896\u18AA\u18BB\u18D7\u18DB\u18EC\u18FF\u1905\u190A\u1910\u1921\u0200LRlr\u188E\u1890\u1892\u1894;\u6557;\u6554;\u6556;\u6553\u0280;DUdu\u18A1\u18A2\u18A4\u18A6\u18A8\u6550;\u6566;\u6569;\u6564;\u6567\u0200LRlr\u18B3\u18B5\u18B7\u18B9;\u655D;\u655A;\u655C;\u6559\u0380;HLRhlr\u18CA\u18CB\u18CD\u18CF\u18D1\u18D3\u18D5\u6551;\u656C;\u6563;\u6560;\u656B;\u6562;\u655Fox;\u69C9\u0200LRlr\u18E4\u18E6\u18E8\u18EA;\u6555;\u6552;\u6510;\u650C\u0280;DUdu\u06BD\u18F7\u18F9\u18FB\u18FD;\u6565;\u6568;\u652C;\u6534inus;\u629Flus;\u629Eimes;\u62A0\u0200LRlr\u1919\u191B\u191D\u191F;\u655B;\u6558;\u6518;\u6514\u0380;HLRhlr\u1930\u1931\u1933\u1935\u1937\u1939\u193B\u6502;\u656A;\u6561;\u655E;\u653C;\u6524;\u651C\u0100ev\u0123\u1942bar\u803B\xA6\u40A6\u0200ceio\u1951\u1956\u195A\u1960r;\uC000\u{1D4B7}mi;\u604Fm\u0100;e\u171A\u171Cl\u0180;bh\u1968\u1969\u196B\u405C;\u69C5sub;\u67C8\u016C\u1974\u197El\u0100;e\u1979\u197A\u6022t\xBB\u197Ap\u0180;Ee\u012F\u1985\u1987;\u6AAE\u0100;q\u06DC\u06DB\u0CE1\u19A7\0\u19E8\u1A11\u1A15\u1A32\0\u1A37\u1A50\0\0\u1AB4\0\0\u1AC1\0\0\u1B21\u1B2E\u1B4D\u1B52\0\u1BFD\0\u1C0C\u0180cpr\u19AD\u19B2\u19DDute;\u4107\u0300;abcds\u19BF\u19C0\u19C4\u19CA\u19D5\u19D9\u6229nd;\u6A44rcup;\u6A49\u0100au\u19CF\u19D2p;\u6A4Bp;\u6A47ot;\u6A40;\uC000\u2229\uFE00\u0100eo\u19E2\u19E5t;\u6041\xEE\u0693\u0200aeiu\u19F0\u19FB\u1A01\u1A05\u01F0\u19F5\0\u19F8s;\u6A4Don;\u410Ddil\u803B\xE7\u40E7rc;\u4109ps\u0100;s\u1A0C\u1A0D\u6A4Cm;\u6A50ot;\u410B\u0180dmn\u1A1B\u1A20\u1A26il\u80BB\xB8\u01ADptyv;\u69B2t\u8100\xA2;e\u1A2D\u1A2E\u40A2r\xE4\u01B2r;\uC000\u{1D520}\u0180cei\u1A3D\u1A40\u1A4Dy;\u4447ck\u0100;m\u1A47\u1A48\u6713ark\xBB\u1A48;\u43C7r\u0380;Ecefms\u1A5F\u1A60\u1A62\u1A6B\u1AA4\u1AAA\u1AAE\u65CB;\u69C3\u0180;el\u1A69\u1A6A\u1A6D\u42C6q;\u6257e\u0261\u1A74\0\0\u1A88rrow\u0100lr\u1A7C\u1A81eft;\u61BAight;\u61BB\u0280RSacd\u1A92\u1A94\u1A96\u1A9A\u1A9F\xBB\u0F47;\u64C8st;\u629Birc;\u629Aash;\u629Dnint;\u6A10id;\u6AEFcir;\u69C2ubs\u0100;u\u1ABB\u1ABC\u6663it\xBB\u1ABC\u02EC\u1AC7\u1AD4\u1AFA\0\u1B0Aon\u0100;e\u1ACD\u1ACE\u403A\u0100;q\xC7\xC6\u026D\u1AD9\0\0\u1AE2a\u0100;t\u1ADE\u1ADF\u402C;\u4040\u0180;fl\u1AE8\u1AE9\u1AEB\u6201\xEE\u1160e\u0100mx\u1AF1\u1AF6ent\xBB\u1AE9e\xF3\u024D\u01E7\u1AFE\0\u1B07\u0100;d\u12BB\u1B02ot;\u6A6Dn\xF4\u0246\u0180fry\u1B10\u1B14\u1B17;\uC000\u{1D554}o\xE4\u0254\u8100\xA9;s\u0155\u1B1Dr;\u6117\u0100ao\u1B25\u1B29rr;\u61B5ss;\u6717\u0100cu\u1B32\u1B37r;\uC000\u{1D4B8}\u0100bp\u1B3C\u1B44\u0100;e\u1B41\u1B42\u6ACF;\u6AD1\u0100;e\u1B49\u1B4A\u6AD0;\u6AD2dot;\u62EF\u0380delprvw\u1B60\u1B6C\u1B77\u1B82\u1BAC\u1BD4\u1BF9arr\u0100lr\u1B68\u1B6A;\u6938;\u6935\u0270\u1B72\0\0\u1B75r;\u62DEc;\u62DFarr\u0100;p\u1B7F\u1B80\u61B6;\u693D\u0300;bcdos\u1B8F\u1B90\u1B96\u1BA1\u1BA5\u1BA8\u622Arcap;\u6A48\u0100au\u1B9B\u1B9Ep;\u6A46p;\u6A4Aot;\u628Dr;\u6A45;\uC000\u222A\uFE00\u0200alrv\u1BB5\u1BBF\u1BDE\u1BE3rr\u0100;m\u1BBC\u1BBD\u61B7;\u693Cy\u0180evw\u1BC7\u1BD4\u1BD8q\u0270\u1BCE\0\0\u1BD2re\xE3\u1B73u\xE3\u1B75ee;\u62CEedge;\u62CFen\u803B\xA4\u40A4earrow\u0100lr\u1BEE\u1BF3eft\xBB\u1B80ight\xBB\u1BBDe\xE4\u1BDD\u0100ci\u1C01\u1C07onin\xF4\u01F7nt;\u6231lcty;\u632D\u0980AHabcdefhijlorstuwz\u1C38\u1C3B\u1C3F\u1C5D\u1C69\u1C75\u1C8A\u1C9E\u1CAC\u1CB7\u1CFB\u1CFF\u1D0D\u1D7B\u1D91\u1DAB\u1DBB\u1DC6\u1DCDr\xF2\u0381ar;\u6965\u0200glrs\u1C48\u1C4D\u1C52\u1C54ger;\u6020eth;\u6138\xF2\u1133h\u0100;v\u1C5A\u1C5B\u6010\xBB\u090A\u016B\u1C61\u1C67arow;\u690Fa\xE3\u0315\u0100ay\u1C6E\u1C73ron;\u410F;\u4434\u0180;ao\u0332\u1C7C\u1C84\u0100gr\u02BF\u1C81r;\u61CAtseq;\u6A77\u0180glm\u1C91\u1C94\u1C98\u803B\xB0\u40B0ta;\u43B4ptyv;\u69B1\u0100ir\u1CA3\u1CA8sht;\u697F;\uC000\u{1D521}ar\u0100lr\u1CB3\u1CB5\xBB\u08DC\xBB\u101E\u0280aegsv\u1CC2\u0378\u1CD6\u1CDC\u1CE0m\u0180;os\u0326\u1CCA\u1CD4nd\u0100;s\u0326\u1CD1uit;\u6666amma;\u43DDin;\u62F2\u0180;io\u1CE7\u1CE8\u1CF8\u40F7de\u8100\xF7;o\u1CE7\u1CF0ntimes;\u62C7n\xF8\u1CF7cy;\u4452c\u026F\u1D06\0\0\u1D0Arn;\u631Eop;\u630D\u0280lptuw\u1D18\u1D1D\u1D22\u1D49\u1D55lar;\u4024f;\uC000\u{1D555}\u0280;emps\u030B\u1D2D\u1D37\u1D3D\u1D42q\u0100;d\u0352\u1D33ot;\u6251inus;\u6238lus;\u6214quare;\u62A1blebarwedg\xE5\xFAn\u0180adh\u112E\u1D5D\u1D67ownarrow\xF3\u1C83arpoon\u0100lr\u1D72\u1D76ef\xF4\u1CB4igh\xF4\u1CB6\u0162\u1D7F\u1D85karo\xF7\u0F42\u026F\u1D8A\0\0\u1D8Ern;\u631Fop;\u630C\u0180cot\u1D98\u1DA3\u1DA6\u0100ry\u1D9D\u1DA1;\uC000\u{1D4B9};\u4455l;\u69F6rok;\u4111\u0100dr\u1DB0\u1DB4ot;\u62F1i\u0100;f\u1DBA\u1816\u65BF\u0100ah\u1DC0\u1DC3r\xF2\u0429a\xF2\u0FA6angle;\u69A6\u0100ci\u1DD2\u1DD5y;\u445Fgrarr;\u67FF\u0900Dacdefglmnopqrstux\u1E01\u1E09\u1E19\u1E38\u0578\u1E3C\u1E49\u1E61\u1E7E\u1EA5\u1EAF\u1EBD\u1EE1\u1F2A\u1F37\u1F44\u1F4E\u1F5A\u0100Do\u1E06\u1D34o\xF4\u1C89\u0100cs\u1E0E\u1E14ute\u803B\xE9\u40E9ter;\u6A6E\u0200aioy\u1E22\u1E27\u1E31\u1E36ron;\u411Br\u0100;c\u1E2D\u1E2E\u6256\u803B\xEA\u40EAlon;\u6255;\u444Dot;\u4117\u0100Dr\u1E41\u1E45ot;\u6252;\uC000\u{1D522}\u0180;rs\u1E50\u1E51\u1E57\u6A9Aave\u803B\xE8\u40E8\u0100;d\u1E5C\u1E5D\u6A96ot;\u6A98\u0200;ils\u1E6A\u1E6B\u1E72\u1E74\u6A99nters;\u63E7;\u6113\u0100;d\u1E79\u1E7A\u6A95ot;\u6A97\u0180aps\u1E85\u1E89\u1E97cr;\u4113ty\u0180;sv\u1E92\u1E93\u1E95\u6205et\xBB\u1E93p\u01001;\u1E9D\u1EA4\u0133\u1EA1\u1EA3;\u6004;\u6005\u6003\u0100gs\u1EAA\u1EAC;\u414Bp;\u6002\u0100gp\u1EB4\u1EB8on;\u4119f;\uC000\u{1D556}\u0180als\u1EC4\u1ECE\u1ED2r\u0100;s\u1ECA\u1ECB\u62D5l;\u69E3us;\u6A71i\u0180;lv\u1EDA\u1EDB\u1EDF\u43B5on\xBB\u1EDB;\u43F5\u0200csuv\u1EEA\u1EF3\u1F0B\u1F23\u0100io\u1EEF\u1E31rc\xBB\u1E2E\u0269\u1EF9\0\0\u1EFB\xED\u0548ant\u0100gl\u1F02\u1F06tr\xBB\u1E5Dess\xBB\u1E7A\u0180aei\u1F12\u1F16\u1F1Als;\u403Dst;\u625Fv\u0100;D\u0235\u1F20D;\u6A78parsl;\u69E5\u0100Da\u1F2F\u1F33ot;\u6253rr;\u6971\u0180cdi\u1F3E\u1F41\u1EF8r;\u612Fo\xF4\u0352\u0100ah\u1F49\u1F4B;\u43B7\u803B\xF0\u40F0\u0100mr\u1F53\u1F57l\u803B\xEB\u40EBo;\u60AC\u0180cip\u1F61\u1F64\u1F67l;\u4021s\xF4\u056E\u0100eo\u1F6C\u1F74ctatio\xEE\u0559nential\xE5\u0579\u09E1\u1F92\0\u1F9E\0\u1FA1\u1FA7\0\0\u1FC6\u1FCC\0\u1FD3\0\u1FE6\u1FEA\u2000\0\u2008\u205Allingdotse\xF1\u1E44y;\u4444male;\u6640\u0180ilr\u1FAD\u1FB3\u1FC1lig;\u8000\uFB03\u0269\u1FB9\0\0\u1FBDg;\u8000\uFB00ig;\u8000\uFB04;\uC000\u{1D523}lig;\u8000\uFB01lig;\uC000fj\u0180alt\u1FD9\u1FDC\u1FE1t;\u666Dig;\u8000\uFB02ns;\u65B1of;\u4192\u01F0\u1FEE\0\u1FF3f;\uC000\u{1D557}\u0100ak\u05BF\u1FF7\u0100;v\u1FFC\u1FFD\u62D4;\u6AD9artint;\u6A0D\u0100ao\u200C\u2055\u0100cs\u2011\u2052\u03B1\u201A\u2030\u2038\u2045\u2048\0\u2050\u03B2\u2022\u2025\u2027\u202A\u202C\0\u202E\u803B\xBD\u40BD;\u6153\u803B\xBC\u40BC;\u6155;\u6159;\u615B\u01B3\u2034\0\u2036;\u6154;\u6156\u02B4\u203E\u2041\0\0\u2043\u803B\xBE\u40BE;\u6157;\u615C5;\u6158\u01B6\u204C\0\u204E;\u615A;\u615D8;\u615El;\u6044wn;\u6322cr;\uC000\u{1D4BB}\u0880Eabcdefgijlnorstv\u2082\u2089\u209F\u20A5\u20B0\u20B4\u20F0\u20F5\u20FA\u20FF\u2103\u2112\u2138\u0317\u213E\u2152\u219E\u0100;l\u064D\u2087;\u6A8C\u0180cmp\u2090\u2095\u209Dute;\u41F5ma\u0100;d\u209C\u1CDA\u43B3;\u6A86reve;\u411F\u0100iy\u20AA\u20AErc;\u411D;\u4433ot;\u4121\u0200;lqs\u063E\u0642\u20BD\u20C9\u0180;qs\u063E\u064C\u20C4lan\xF4\u0665\u0200;cdl\u0665\u20D2\u20D5\u20E5c;\u6AA9ot\u0100;o\u20DC\u20DD\u6A80\u0100;l\u20E2\u20E3\u6A82;\u6A84\u0100;e\u20EA\u20ED\uC000\u22DB\uFE00s;\u6A94r;\uC000\u{1D524}\u0100;g\u0673\u061Bmel;\u6137cy;\u4453\u0200;Eaj\u065A\u210C\u210E\u2110;\u6A92;\u6AA5;\u6AA4\u0200Eaes\u211B\u211D\u2129\u2134;\u6269p\u0100;p\u2123\u2124\u6A8Arox\xBB\u2124\u0100;q\u212E\u212F\u6A88\u0100;q\u212E\u211Bim;\u62E7pf;\uC000\u{1D558}\u0100ci\u2143\u2146r;\u610Am\u0180;el\u066B\u214E\u2150;\u6A8E;\u6A90\u8300>;cdlqr\u05EE\u2160\u216A\u216E\u2173\u2179\u0100ci\u2165\u2167;\u6AA7r;\u6A7Aot;\u62D7Par;\u6995uest;\u6A7C\u0280adels\u2184\u216A\u2190\u0656\u219B\u01F0\u2189\0\u218Epro\xF8\u209Er;\u6978q\u0100lq\u063F\u2196les\xF3\u2088i\xED\u066B\u0100en\u21A3\u21ADrtneqq;\uC000\u2269\uFE00\xC5\u21AA\u0500Aabcefkosy\u21C4\u21C7\u21F1\u21F5\u21FA\u2218\u221D\u222F\u2268\u227Dr\xF2\u03A0\u0200ilmr\u21D0\u21D4\u21D7\u21DBrs\xF0\u1484f\xBB\u2024il\xF4\u06A9\u0100dr\u21E0\u21E4cy;\u444A\u0180;cw\u08F4\u21EB\u21EFir;\u6948;\u61ADar;\u610Firc;\u4125\u0180alr\u2201\u220E\u2213rts\u0100;u\u2209\u220A\u6665it\xBB\u220Alip;\u6026con;\u62B9r;\uC000\u{1D525}s\u0100ew\u2223\u2229arow;\u6925arow;\u6926\u0280amopr\u223A\u223E\u2243\u225E\u2263rr;\u61FFtht;\u623Bk\u0100lr\u2249\u2253eftarrow;\u61A9ightarrow;\u61AAf;\uC000\u{1D559}bar;\u6015\u0180clt\u226F\u2274\u2278r;\uC000\u{1D4BD}as\xE8\u21F4rok;\u4127\u0100bp\u2282\u2287ull;\u6043hen\xBB\u1C5B\u0AE1\u22A3\0\u22AA\0\u22B8\u22C5\u22CE\0\u22D5\u22F3\0\0\u22F8\u2322\u2367\u2362\u237F\0\u2386\u23AA\u23B4cute\u803B\xED\u40ED\u0180;iy\u0771\u22B0\u22B5rc\u803B\xEE\u40EE;\u4438\u0100cx\u22BC\u22BFy;\u4435cl\u803B\xA1\u40A1\u0100fr\u039F\u22C9;\uC000\u{1D526}rave\u803B\xEC\u40EC\u0200;ino\u073E\u22DD\u22E9\u22EE\u0100in\u22E2\u22E6nt;\u6A0Ct;\u622Dfin;\u69DCta;\u6129lig;\u4133\u0180aop\u22FE\u231A\u231D\u0180cgt\u2305\u2308\u2317r;\u412B\u0180elp\u071F\u230F\u2313in\xE5\u078Ear\xF4\u0720h;\u4131f;\u62B7ed;\u41B5\u0280;cfot\u04F4\u232C\u2331\u233D\u2341are;\u6105in\u0100;t\u2338\u2339\u621Eie;\u69DDdo\xF4\u2319\u0280;celp\u0757\u234C\u2350\u235B\u2361al;\u62BA\u0100gr\u2355\u2359er\xF3\u1563\xE3\u234Darhk;\u6A17rod;\u6A3C\u0200cgpt\u236F\u2372\u2376\u237By;\u4451on;\u412Ff;\uC000\u{1D55A}a;\u43B9uest\u803B\xBF\u40BF\u0100ci\u238A\u238Fr;\uC000\u{1D4BE}n\u0280;Edsv\u04F4\u239B\u239D\u23A1\u04F3;\u62F9ot;\u62F5\u0100;v\u23A6\u23A7\u62F4;\u62F3\u0100;i\u0777\u23AElde;\u4129\u01EB\u23B8\0\u23BCcy;\u4456l\u803B\xEF\u40EF\u0300cfmosu\u23CC\u23D7\u23DC\u23E1\u23E7\u23F5\u0100iy\u23D1\u23D5rc;\u4135;\u4439r;\uC000\u{1D527}ath;\u4237pf;\uC000\u{1D55B}\u01E3\u23EC\0\u23F1r;\uC000\u{1D4BF}rcy;\u4458kcy;\u4454\u0400acfghjos\u240B\u2416\u2422\u2427\u242D\u2431\u2435\u243Bppa\u0100;v\u2413\u2414\u43BA;\u43F0\u0100ey\u241B\u2420dil;\u4137;\u443Ar;\uC000\u{1D528}reen;\u4138cy;\u4445cy;\u445Cpf;\uC000\u{1D55C}cr;\uC000\u{1D4C0}\u0B80ABEHabcdefghjlmnoprstuv\u2470\u2481\u2486\u248D\u2491\u250E\u253D\u255A\u2580\u264E\u265E\u2665\u2679\u267D\u269A\u26B2\u26D8\u275D\u2768\u278B\u27C0\u2801\u2812\u0180art\u2477\u247A\u247Cr\xF2\u09C6\xF2\u0395ail;\u691Barr;\u690E\u0100;g\u0994\u248B;\u6A8Bar;\u6962\u0963\u24A5\0\u24AA\0\u24B1\0\0\0\0\0\u24B5\u24BA\0\u24C6\u24C8\u24CD\0\u24F9ute;\u413Amptyv;\u69B4ra\xEE\u084Cbda;\u43BBg\u0180;dl\u088E\u24C1\u24C3;\u6991\xE5\u088E;\u6A85uo\u803B\xAB\u40ABr\u0400;bfhlpst\u0899\u24DE\u24E6\u24E9\u24EB\u24EE\u24F1\u24F5\u0100;f\u089D\u24E3s;\u691Fs;\u691D\xEB\u2252p;\u61ABl;\u6939im;\u6973l;\u61A2\u0180;ae\u24FF\u2500\u2504\u6AABil;\u6919\u0100;s\u2509\u250A\u6AAD;\uC000\u2AAD\uFE00\u0180abr\u2515\u2519\u251Drr;\u690Crk;\u6772\u0100ak\u2522\u252Cc\u0100ek\u2528\u252A;\u407B;\u405B\u0100es\u2531\u2533;\u698Bl\u0100du\u2539\u253B;\u698F;\u698D\u0200aeuy\u2546\u254B\u2556\u2558ron;\u413E\u0100di\u2550\u2554il;\u413C\xEC\u08B0\xE2\u2529;\u443B\u0200cqrs\u2563\u2566\u256D\u257Da;\u6936uo\u0100;r\u0E19\u1746\u0100du\u2572\u2577har;\u6967shar;\u694Bh;\u61B2\u0280;fgqs\u258B\u258C\u0989\u25F3\u25FF\u6264t\u0280ahlrt\u2598\u25A4\u25B7\u25C2\u25E8rrow\u0100;t\u0899\u25A1a\xE9\u24F6arpoon\u0100du\u25AF\u25B4own\xBB\u045Ap\xBB\u0966eftarrows;\u61C7ight\u0180ahs\u25CD\u25D6\u25DErrow\u0100;s\u08F4\u08A7arpoon\xF3\u0F98quigarro\xF7\u21F0hreetimes;\u62CB\u0180;qs\u258B\u0993\u25FAlan\xF4\u09AC\u0280;cdgs\u09AC\u260A\u260D\u261D\u2628c;\u6AA8ot\u0100;o\u2614\u2615\u6A7F\u0100;r\u261A\u261B\u6A81;\u6A83\u0100;e\u2622\u2625\uC000\u22DA\uFE00s;\u6A93\u0280adegs\u2633\u2639\u263D\u2649\u264Bppro\xF8\u24C6ot;\u62D6q\u0100gq\u2643\u2645\xF4\u0989gt\xF2\u248C\xF4\u099Bi\xED\u09B2\u0180ilr\u2655\u08E1\u265Asht;\u697C;\uC000\u{1D529}\u0100;E\u099C\u2663;\u6A91\u0161\u2669\u2676r\u0100du\u25B2\u266E\u0100;l\u0965\u2673;\u696Alk;\u6584cy;\u4459\u0280;acht\u0A48\u2688\u268B\u2691\u2696r\xF2\u25C1orne\xF2\u1D08ard;\u696Bri;\u65FA\u0100io\u269F\u26A4dot;\u4140ust\u0100;a\u26AC\u26AD\u63B0che\xBB\u26AD\u0200Eaes\u26BB\u26BD\u26C9\u26D4;\u6268p\u0100;p\u26C3\u26C4\u6A89rox\xBB\u26C4\u0100;q\u26CE\u26CF\u6A87\u0100;q\u26CE\u26BBim;\u62E6\u0400abnoptwz\u26E9\u26F4\u26F7\u271A\u272F\u2741\u2747\u2750\u0100nr\u26EE\u26F1g;\u67ECr;\u61FDr\xEB\u08C1g\u0180lmr\u26FF\u270D\u2714eft\u0100ar\u09E6\u2707ight\xE1\u09F2apsto;\u67FCight\xE1\u09FDparrow\u0100lr\u2725\u2729ef\xF4\u24EDight;\u61AC\u0180afl\u2736\u2739\u273Dr;\u6985;\uC000\u{1D55D}us;\u6A2Dimes;\u6A34\u0161\u274B\u274Fst;\u6217\xE1\u134E\u0180;ef\u2757\u2758\u1800\u65CAnge\xBB\u2758ar\u0100;l\u2764\u2765\u4028t;\u6993\u0280achmt\u2773\u2776\u277C\u2785\u2787r\xF2\u08A8orne\xF2\u1D8Car\u0100;d\u0F98\u2783;\u696D;\u600Eri;\u62BF\u0300achiqt\u2798\u279D\u0A40\u27A2\u27AE\u27BBquo;\u6039r;\uC000\u{1D4C1}m\u0180;eg\u09B2\u27AA\u27AC;\u6A8D;\u6A8F\u0100bu\u252A\u27B3o\u0100;r\u0E1F\u27B9;\u601Arok;\u4142\u8400<;cdhilqr\u082B\u27D2\u2639\u27DC\u27E0\u27E5\u27EA\u27F0\u0100ci\u27D7\u27D9;\u6AA6r;\u6A79re\xE5\u25F2mes;\u62C9arr;\u6976uest;\u6A7B\u0100Pi\u27F5\u27F9ar;\u6996\u0180;ef\u2800\u092D\u181B\u65C3r\u0100du\u2807\u280Dshar;\u694Ahar;\u6966\u0100en\u2817\u2821rtneqq;\uC000\u2268\uFE00\xC5\u281E\u0700Dacdefhilnopsu\u2840\u2845\u2882\u288E\u2893\u28A0\u28A5\u28A8\u28DA\u28E2\u28E4\u0A83\u28F3\u2902Dot;\u623A\u0200clpr\u284E\u2852\u2863\u287Dr\u803B\xAF\u40AF\u0100et\u2857\u2859;\u6642\u0100;e\u285E\u285F\u6720se\xBB\u285F\u0100;s\u103B\u2868to\u0200;dlu\u103B\u2873\u2877\u287Bow\xEE\u048Cef\xF4\u090F\xF0\u13D1ker;\u65AE\u0100oy\u2887\u288Cmma;\u6A29;\u443Cash;\u6014asuredangle\xBB\u1626r;\uC000\u{1D52A}o;\u6127\u0180cdn\u28AF\u28B4\u28C9ro\u803B\xB5\u40B5\u0200;acd\u1464\u28BD\u28C0\u28C4s\xF4\u16A7ir;\u6AF0ot\u80BB\xB7\u01B5us\u0180;bd\u28D2\u1903\u28D3\u6212\u0100;u\u1D3C\u28D8;\u6A2A\u0163\u28DE\u28E1p;\u6ADB\xF2\u2212\xF0\u0A81\u0100dp\u28E9\u28EEels;\u62A7f;\uC000\u{1D55E}\u0100ct\u28F8\u28FDr;\uC000\u{1D4C2}pos\xBB\u159D\u0180;lm\u2909\u290A\u290D\u43BCtimap;\u62B8\u0C00GLRVabcdefghijlmoprstuvw\u2942\u2953\u297E\u2989\u2998\u29DA\u29E9\u2A15\u2A1A\u2A58\u2A5D\u2A83\u2A95\u2AA4\u2AA8\u2B04\u2B07\u2B44\u2B7F\u2BAE\u2C34\u2C67\u2C7C\u2CE9\u0100gt\u2947\u294B;\uC000\u22D9\u0338\u0100;v\u2950\u0BCF\uC000\u226B\u20D2\u0180elt\u295A\u2972\u2976ft\u0100ar\u2961\u2967rrow;\u61CDightarrow;\u61CE;\uC000\u22D8\u0338\u0100;v\u297B\u0C47\uC000\u226A\u20D2ightarrow;\u61CF\u0100Dd\u298E\u2993ash;\u62AFash;\u62AE\u0280bcnpt\u29A3\u29A7\u29AC\u29B1\u29CCla\xBB\u02DEute;\u4144g;\uC000\u2220\u20D2\u0280;Eiop\u0D84\u29BC\u29C0\u29C5\u29C8;\uC000\u2A70\u0338d;\uC000\u224B\u0338s;\u4149ro\xF8\u0D84ur\u0100;a\u29D3\u29D4\u666El\u0100;s\u29D3\u0B38\u01F3\u29DF\0\u29E3p\u80BB\xA0\u0B37mp\u0100;e\u0BF9\u0C00\u0280aeouy\u29F4\u29FE\u2A03\u2A10\u2A13\u01F0\u29F9\0\u29FB;\u6A43on;\u4148dil;\u4146ng\u0100;d\u0D7E\u2A0Aot;\uC000\u2A6D\u0338p;\u6A42;\u443Dash;\u6013\u0380;Aadqsx\u0B92\u2A29\u2A2D\u2A3B\u2A41\u2A45\u2A50rr;\u61D7r\u0100hr\u2A33\u2A36k;\u6924\u0100;o\u13F2\u13F0ot;\uC000\u2250\u0338ui\xF6\u0B63\u0100ei\u2A4A\u2A4Ear;\u6928\xED\u0B98ist\u0100;s\u0BA0\u0B9Fr;\uC000\u{1D52B}\u0200Eest\u0BC5\u2A66\u2A79\u2A7C\u0180;qs\u0BBC\u2A6D\u0BE1\u0180;qs\u0BBC\u0BC5\u2A74lan\xF4\u0BE2i\xED\u0BEA\u0100;r\u0BB6\u2A81\xBB\u0BB7\u0180Aap\u2A8A\u2A8D\u2A91r\xF2\u2971rr;\u61AEar;\u6AF2\u0180;sv\u0F8D\u2A9C\u0F8C\u0100;d\u2AA1\u2AA2\u62FC;\u62FAcy;\u445A\u0380AEadest\u2AB7\u2ABA\u2ABE\u2AC2\u2AC5\u2AF6\u2AF9r\xF2\u2966;\uC000\u2266\u0338rr;\u619Ar;\u6025\u0200;fqs\u0C3B\u2ACE\u2AE3\u2AEFt\u0100ar\u2AD4\u2AD9rro\xF7\u2AC1ightarro\xF7\u2A90\u0180;qs\u0C3B\u2ABA\u2AEAlan\xF4\u0C55\u0100;s\u0C55\u2AF4\xBB\u0C36i\xED\u0C5D\u0100;r\u0C35\u2AFEi\u0100;e\u0C1A\u0C25i\xE4\u0D90\u0100pt\u2B0C\u2B11f;\uC000\u{1D55F}\u8180\xAC;in\u2B19\u2B1A\u2B36\u40ACn\u0200;Edv\u0B89\u2B24\u2B28\u2B2E;\uC000\u22F9\u0338ot;\uC000\u22F5\u0338\u01E1\u0B89\u2B33\u2B35;\u62F7;\u62F6i\u0100;v\u0CB8\u2B3C\u01E1\u0CB8\u2B41\u2B43;\u62FE;\u62FD\u0180aor\u2B4B\u2B63\u2B69r\u0200;ast\u0B7B\u2B55\u2B5A\u2B5Flle\xEC\u0B7Bl;\uC000\u2AFD\u20E5;\uC000\u2202\u0338lint;\u6A14\u0180;ce\u0C92\u2B70\u2B73u\xE5\u0CA5\u0100;c\u0C98\u2B78\u0100;e\u0C92\u2B7D\xF1\u0C98\u0200Aait\u2B88\u2B8B\u2B9D\u2BA7r\xF2\u2988rr\u0180;cw\u2B94\u2B95\u2B99\u619B;\uC000\u2933\u0338;\uC000\u219D\u0338ghtarrow\xBB\u2B95ri\u0100;e\u0CCB\u0CD6\u0380chimpqu\u2BBD\u2BCD\u2BD9\u2B04\u0B78\u2BE4\u2BEF\u0200;cer\u0D32\u2BC6\u0D37\u2BC9u\xE5\u0D45;\uC000\u{1D4C3}ort\u026D\u2B05\0\0\u2BD6ar\xE1\u2B56m\u0100;e\u0D6E\u2BDF\u0100;q\u0D74\u0D73su\u0100bp\u2BEB\u2BED\xE5\u0CF8\xE5\u0D0B\u0180bcp\u2BF6\u2C11\u2C19\u0200;Ees\u2BFF\u2C00\u0D22\u2C04\u6284;\uC000\u2AC5\u0338et\u0100;e\u0D1B\u2C0Bq\u0100;q\u0D23\u2C00c\u0100;e\u0D32\u2C17\xF1\u0D38\u0200;Ees\u2C22\u2C23\u0D5F\u2C27\u6285;\uC000\u2AC6\u0338et\u0100;e\u0D58\u2C2Eq\u0100;q\u0D60\u2C23\u0200gilr\u2C3D\u2C3F\u2C45\u2C47\xEC\u0BD7lde\u803B\xF1\u40F1\xE7\u0C43iangle\u0100lr\u2C52\u2C5Ceft\u0100;e\u0C1A\u2C5A\xF1\u0C26ight\u0100;e\u0CCB\u2C65\xF1\u0CD7\u0100;m\u2C6C\u2C6D\u43BD\u0180;es\u2C74\u2C75\u2C79\u4023ro;\u6116p;\u6007\u0480DHadgilrs\u2C8F\u2C94\u2C99\u2C9E\u2CA3\u2CB0\u2CB6\u2CD3\u2CE3ash;\u62ADarr;\u6904p;\uC000\u224D\u20D2ash;\u62AC\u0100et\u2CA8\u2CAC;\uC000\u2265\u20D2;\uC000>\u20D2nfin;\u69DE\u0180Aet\u2CBD\u2CC1\u2CC5rr;\u6902;\uC000\u2264\u20D2\u0100;r\u2CCA\u2CCD\uC000<\u20D2ie;\uC000\u22B4\u20D2\u0100At\u2CD8\u2CDCrr;\u6903rie;\uC000\u22B5\u20D2im;\uC000\u223C\u20D2\u0180Aan\u2CF0\u2CF4\u2D02rr;\u61D6r\u0100hr\u2CFA\u2CFDk;\u6923\u0100;o\u13E7\u13E5ear;\u6927\u1253\u1A95\0\0\0\0\0\0\0\0\0\0\0\0\0\u2D2D\0\u2D38\u2D48\u2D60\u2D65\u2D72\u2D84\u1B07\0\0\u2D8D\u2DAB\0\u2DC8\u2DCE\0\u2DDC\u2E19\u2E2B\u2E3E\u2E43\u0100cs\u2D31\u1A97ute\u803B\xF3\u40F3\u0100iy\u2D3C\u2D45r\u0100;c\u1A9E\u2D42\u803B\xF4\u40F4;\u443E\u0280abios\u1AA0\u2D52\u2D57\u01C8\u2D5Alac;\u4151v;\u6A38old;\u69BClig;\u4153\u0100cr\u2D69\u2D6Dir;\u69BF;\uC000\u{1D52C}\u036F\u2D79\0\0\u2D7C\0\u2D82n;\u42DBave\u803B\xF2\u40F2;\u69C1\u0100bm\u2D88\u0DF4ar;\u69B5\u0200acit\u2D95\u2D98\u2DA5\u2DA8r\xF2\u1A80\u0100ir\u2D9D\u2DA0r;\u69BEoss;\u69BBn\xE5\u0E52;\u69C0\u0180aei\u2DB1\u2DB5\u2DB9cr;\u414Dga;\u43C9\u0180cdn\u2DC0\u2DC5\u01CDron;\u43BF;\u69B6pf;\uC000\u{1D560}\u0180ael\u2DD4\u2DD7\u01D2r;\u69B7rp;\u69B9\u0380;adiosv\u2DEA\u2DEB\u2DEE\u2E08\u2E0D\u2E10\u2E16\u6228r\xF2\u1A86\u0200;efm\u2DF7\u2DF8\u2E02\u2E05\u6A5Dr\u0100;o\u2DFE\u2DFF\u6134f\xBB\u2DFF\u803B\xAA\u40AA\u803B\xBA\u40BAgof;\u62B6r;\u6A56lope;\u6A57;\u6A5B\u0180clo\u2E1F\u2E21\u2E27\xF2\u2E01ash\u803B\xF8\u40F8l;\u6298i\u016C\u2E2F\u2E34de\u803B\xF5\u40F5es\u0100;a\u01DB\u2E3As;\u6A36ml\u803B\xF6\u40F6bar;\u633D\u0AE1\u2E5E\0\u2E7D\0\u2E80\u2E9D\0\u2EA2\u2EB9\0\0\u2ECB\u0E9C\0\u2F13\0\0\u2F2B\u2FBC\0\u2FC8r\u0200;ast\u0403\u2E67\u2E72\u0E85\u8100\xB6;l\u2E6D\u2E6E\u40B6le\xEC\u0403\u0269\u2E78\0\0\u2E7Bm;\u6AF3;\u6AFDy;\u443Fr\u0280cimpt\u2E8B\u2E8F\u2E93\u1865\u2E97nt;\u4025od;\u402Eil;\u6030enk;\u6031r;\uC000\u{1D52D}\u0180imo\u2EA8\u2EB0\u2EB4\u0100;v\u2EAD\u2EAE\u43C6;\u43D5ma\xF4\u0A76ne;\u660E\u0180;tv\u2EBF\u2EC0\u2EC8\u43C0chfork\xBB\u1FFD;\u43D6\u0100au\u2ECF\u2EDFn\u0100ck\u2ED5\u2EDDk\u0100;h\u21F4\u2EDB;\u610E\xF6\u21F4s\u0480;abcdemst\u2EF3\u2EF4\u1908\u2EF9\u2EFD\u2F04\u2F06\u2F0A\u2F0E\u402Bcir;\u6A23ir;\u6A22\u0100ou\u1D40\u2F02;\u6A25;\u6A72n\u80BB\xB1\u0E9Dim;\u6A26wo;\u6A27\u0180ipu\u2F19\u2F20\u2F25ntint;\u6A15f;\uC000\u{1D561}nd\u803B\xA3\u40A3\u0500;Eaceinosu\u0EC8\u2F3F\u2F41\u2F44\u2F47\u2F81\u2F89\u2F92\u2F7E\u2FB6;\u6AB3p;\u6AB7u\xE5\u0ED9\u0100;c\u0ECE\u2F4C\u0300;acens\u0EC8\u2F59\u2F5F\u2F66\u2F68\u2F7Eppro\xF8\u2F43urlye\xF1\u0ED9\xF1\u0ECE\u0180aes\u2F6F\u2F76\u2F7Approx;\u6AB9qq;\u6AB5im;\u62E8i\xED\u0EDFme\u0100;s\u2F88\u0EAE\u6032\u0180Eas\u2F78\u2F90\u2F7A\xF0\u2F75\u0180dfp\u0EEC\u2F99\u2FAF\u0180als\u2FA0\u2FA5\u2FAAlar;\u632Eine;\u6312urf;\u6313\u0100;t\u0EFB\u2FB4\xEF\u0EFBrel;\u62B0\u0100ci\u2FC0\u2FC5r;\uC000\u{1D4C5};\u43C8ncsp;\u6008\u0300fiopsu\u2FDA\u22E2\u2FDF\u2FE5\u2FEB\u2FF1r;\uC000\u{1D52E}pf;\uC000\u{1D562}rime;\u6057cr;\uC000\u{1D4C6}\u0180aeo\u2FF8\u3009\u3013t\u0100ei\u2FFE\u3005rnion\xF3\u06B0nt;\u6A16st\u0100;e\u3010\u3011\u403F\xF1\u1F19\xF4\u0F14\u0A80ABHabcdefhilmnoprstux\u3040\u3051\u3055\u3059\u30E0\u310E\u312B\u3147\u3162\u3172\u318E\u3206\u3215\u3224\u3229\u3258\u326E\u3272\u3290\u32B0\u32B7\u0180art\u3047\u304A\u304Cr\xF2\u10B3\xF2\u03DDail;\u691Car\xF2\u1C65ar;\u6964\u0380cdenqrt\u3068\u3075\u3078\u307F\u308F\u3094\u30CC\u0100eu\u306D\u3071;\uC000\u223D\u0331te;\u4155i\xE3\u116Emptyv;\u69B3g\u0200;del\u0FD1\u3089\u308B\u308D;\u6992;\u69A5\xE5\u0FD1uo\u803B\xBB\u40BBr\u0580;abcfhlpstw\u0FDC\u30AC\u30AF\u30B7\u30B9\u30BC\u30BE\u30C0\u30C3\u30C7\u30CAp;\u6975\u0100;f\u0FE0\u30B4s;\u6920;\u6933s;\u691E\xEB\u225D\xF0\u272El;\u6945im;\u6974l;\u61A3;\u619D\u0100ai\u30D1\u30D5il;\u691Ao\u0100;n\u30DB\u30DC\u6236al\xF3\u0F1E\u0180abr\u30E7\u30EA\u30EEr\xF2\u17E5rk;\u6773\u0100ak\u30F3\u30FDc\u0100ek\u30F9\u30FB;\u407D;\u405D\u0100es\u3102\u3104;\u698Cl\u0100du\u310A\u310C;\u698E;\u6990\u0200aeuy\u3117\u311C\u3127\u3129ron;\u4159\u0100di\u3121\u3125il;\u4157\xEC\u0FF2\xE2\u30FA;\u4440\u0200clqs\u3134\u3137\u313D\u3144a;\u6937dhar;\u6969uo\u0100;r\u020E\u020Dh;\u61B3\u0180acg\u314E\u315F\u0F44l\u0200;ips\u0F78\u3158\u315B\u109Cn\xE5\u10BBar\xF4\u0FA9t;\u65AD\u0180ilr\u3169\u1023\u316Esht;\u697D;\uC000\u{1D52F}\u0100ao\u3177\u3186r\u0100du\u317D\u317F\xBB\u047B\u0100;l\u1091\u3184;\u696C\u0100;v\u318B\u318C\u43C1;\u43F1\u0180gns\u3195\u31F9\u31FCht\u0300ahlrst\u31A4\u31B0\u31C2\u31D8\u31E4\u31EErrow\u0100;t\u0FDC\u31ADa\xE9\u30C8arpoon\u0100du\u31BB\u31BFow\xEE\u317Ep\xBB\u1092eft\u0100ah\u31CA\u31D0rrow\xF3\u0FEAarpoon\xF3\u0551ightarrows;\u61C9quigarro\xF7\u30CBhreetimes;\u62CCg;\u42DAingdotse\xF1\u1F32\u0180ahm\u320D\u3210\u3213r\xF2\u0FEAa\xF2\u0551;\u600Foust\u0100;a\u321E\u321F\u63B1che\xBB\u321Fmid;\u6AEE\u0200abpt\u3232\u323D\u3240\u3252\u0100nr\u3237\u323Ag;\u67EDr;\u61FEr\xEB\u1003\u0180afl\u3247\u324A\u324Er;\u6986;\uC000\u{1D563}us;\u6A2Eimes;\u6A35\u0100ap\u325D\u3267r\u0100;g\u3263\u3264\u4029t;\u6994olint;\u6A12ar\xF2\u31E3\u0200achq\u327B\u3280\u10BC\u3285quo;\u603Ar;\uC000\u{1D4C7}\u0100bu\u30FB\u328Ao\u0100;r\u0214\u0213\u0180hir\u3297\u329B\u32A0re\xE5\u31F8mes;\u62CAi\u0200;efl\u32AA\u1059\u1821\u32AB\u65B9tri;\u69CEluhar;\u6968;\u611E\u0D61\u32D5\u32DB\u32DF\u332C\u3338\u3371\0\u337A\u33A4\0\0\u33EC\u33F0\0\u3428\u3448\u345A\u34AD\u34B1\u34CA\u34F1\0\u3616\0\0\u3633cute;\u415Bqu\xEF\u27BA\u0500;Eaceinpsy\u11ED\u32F3\u32F5\u32FF\u3302\u330B\u330F\u331F\u3326\u3329;\u6AB4\u01F0\u32FA\0\u32FC;\u6AB8on;\u4161u\xE5\u11FE\u0100;d\u11F3\u3307il;\u415Frc;\u415D\u0180Eas\u3316\u3318\u331B;\u6AB6p;\u6ABAim;\u62E9olint;\u6A13i\xED\u1204;\u4441ot\u0180;be\u3334\u1D47\u3335\u62C5;\u6A66\u0380Aacmstx\u3346\u334A\u3357\u335B\u335E\u3363\u336Drr;\u61D8r\u0100hr\u3350\u3352\xEB\u2228\u0100;o\u0A36\u0A34t\u803B\xA7\u40A7i;\u403Bwar;\u6929m\u0100in\u3369\xF0nu\xF3\xF1t;\u6736r\u0100;o\u3376\u2055\uC000\u{1D530}\u0200acoy\u3382\u3386\u3391\u33A0rp;\u666F\u0100hy\u338B\u338Fcy;\u4449;\u4448rt\u026D\u3399\0\0\u339Ci\xE4\u1464ara\xEC\u2E6F\u803B\xAD\u40AD\u0100gm\u33A8\u33B4ma\u0180;fv\u33B1\u33B2\u33B2\u43C3;\u43C2\u0400;deglnpr\u12AB\u33C5\u33C9\u33CE\u33D6\u33DE\u33E1\u33E6ot;\u6A6A\u0100;q\u12B1\u12B0\u0100;E\u33D3\u33D4\u6A9E;\u6AA0\u0100;E\u33DB\u33DC\u6A9D;\u6A9Fe;\u6246lus;\u6A24arr;\u6972ar\xF2\u113D\u0200aeit\u33F8\u3408\u340F\u3417\u0100ls\u33FD\u3404lsetm\xE9\u336Ahp;\u6A33parsl;\u69E4\u0100dl\u1463\u3414e;\u6323\u0100;e\u341C\u341D\u6AAA\u0100;s\u3422\u3423\u6AAC;\uC000\u2AAC\uFE00\u0180flp\u342E\u3433\u3442tcy;\u444C\u0100;b\u3438\u3439\u402F\u0100;a\u343E\u343F\u69C4r;\u633Ff;\uC000\u{1D564}a\u0100dr\u344D\u0402es\u0100;u\u3454\u3455\u6660it\xBB\u3455\u0180csu\u3460\u3479\u349F\u0100au\u3465\u346Fp\u0100;s\u1188\u346B;\uC000\u2293\uFE00p\u0100;s\u11B4\u3475;\uC000\u2294\uFE00u\u0100bp\u347F\u348F\u0180;es\u1197\u119C\u3486et\u0100;e\u1197\u348D\xF1\u119D\u0180;es\u11A8\u11AD\u3496et\u0100;e\u11A8\u349D\xF1\u11AE\u0180;af\u117B\u34A6\u05B0r\u0165\u34AB\u05B1\xBB\u117Car\xF2\u1148\u0200cemt\u34B9\u34BE\u34C2\u34C5r;\uC000\u{1D4C8}tm\xEE\xF1i\xEC\u3415ar\xE6\u11BE\u0100ar\u34CE\u34D5r\u0100;f\u34D4\u17BF\u6606\u0100an\u34DA\u34EDight\u0100ep\u34E3\u34EApsilo\xEE\u1EE0h\xE9\u2EAFs\xBB\u2852\u0280bcmnp\u34FB\u355E\u1209\u358B\u358E\u0480;Edemnprs\u350E\u350F\u3511\u3515\u351E\u3523\u352C\u3531\u3536\u6282;\u6AC5ot;\u6ABD\u0100;d\u11DA\u351Aot;\u6AC3ult;\u6AC1\u0100Ee\u3528\u352A;\u6ACB;\u628Alus;\u6ABFarr;\u6979\u0180eiu\u353D\u3552\u3555t\u0180;en\u350E\u3545\u354Bq\u0100;q\u11DA\u350Feq\u0100;q\u352B\u3528m;\u6AC7\u0100bp\u355A\u355C;\u6AD5;\u6AD3c\u0300;acens\u11ED\u356C\u3572\u3579\u357B\u3326ppro\xF8\u32FAurlye\xF1\u11FE\xF1\u11F3\u0180aes\u3582\u3588\u331Bppro\xF8\u331Aq\xF1\u3317g;\u666A\u0680123;Edehlmnps\u35A9\u35AC\u35AF\u121C\u35B2\u35B4\u35C0\u35C9\u35D5\u35DA\u35DF\u35E8\u35ED\u803B\xB9\u40B9\u803B\xB2\u40B2\u803B\xB3\u40B3;\u6AC6\u0100os\u35B9\u35BCt;\u6ABEub;\u6AD8\u0100;d\u1222\u35C5ot;\u6AC4s\u0100ou\u35CF\u35D2l;\u67C9b;\u6AD7arr;\u697Bult;\u6AC2\u0100Ee\u35E4\u35E6;\u6ACC;\u628Blus;\u6AC0\u0180eiu\u35F4\u3609\u360Ct\u0180;en\u121C\u35FC\u3602q\u0100;q\u1222\u35B2eq\u0100;q\u35E7\u35E4m;\u6AC8\u0100bp\u3611\u3613;\u6AD4;\u6AD6\u0180Aan\u361C\u3620\u362Drr;\u61D9r\u0100hr\u3626\u3628\xEB\u222E\u0100;o\u0A2B\u0A29war;\u692Alig\u803B\xDF\u40DF\u0BE1\u3651\u365D\u3660\u12CE\u3673\u3679\0\u367E\u36C2\0\0\0\0\0\u36DB\u3703\0\u3709\u376C\0\0\0\u3787\u0272\u3656\0\0\u365Bget;\u6316;\u43C4r\xEB\u0E5F\u0180aey\u3666\u366B\u3670ron;\u4165dil;\u4163;\u4442lrec;\u6315r;\uC000\u{1D531}\u0200eiko\u3686\u369D\u36B5\u36BC\u01F2\u368B\0\u3691e\u01004f\u1284\u1281a\u0180;sv\u3698\u3699\u369B\u43B8ym;\u43D1\u0100cn\u36A2\u36B2k\u0100as\u36A8\u36AEppro\xF8\u12C1im\xBB\u12ACs\xF0\u129E\u0100as\u36BA\u36AE\xF0\u12C1rn\u803B\xFE\u40FE\u01EC\u031F\u36C6\u22E7es\u8180\xD7;bd\u36CF\u36D0\u36D8\u40D7\u0100;a\u190F\u36D5r;\u6A31;\u6A30\u0180eps\u36E1\u36E3\u3700\xE1\u2A4D\u0200;bcf\u0486\u36EC\u36F0\u36F4ot;\u6336ir;\u6AF1\u0100;o\u36F9\u36FC\uC000\u{1D565}rk;\u6ADA\xE1\u3362rime;\u6034\u0180aip\u370F\u3712\u3764d\xE5\u1248\u0380adempst\u3721\u374D\u3740\u3751\u3757\u375C\u375Fngle\u0280;dlqr\u3730\u3731\u3736\u3740\u3742\u65B5own\xBB\u1DBBeft\u0100;e\u2800\u373E\xF1\u092E;\u625Cight\u0100;e\u32AA\u374B\xF1\u105Aot;\u65ECinus;\u6A3Alus;\u6A39b;\u69CDime;\u6A3Bezium;\u63E2\u0180cht\u3772\u377D\u3781\u0100ry\u3777\u377B;\uC000\u{1D4C9};\u4446cy;\u445Brok;\u4167\u0100io\u378B\u378Ex\xF4\u1777head\u0100lr\u3797\u37A0eftarro\xF7\u084Fightarrow\xBB\u0F5D\u0900AHabcdfghlmoprstuw\u37D0\u37D3\u37D7\u37E4\u37F0\u37FC\u380E\u381C\u3823\u3834\u3851\u385D\u386B\u38A9\u38CC\u38D2\u38EA\u38F6r\xF2\u03EDar;\u6963\u0100cr\u37DC\u37E2ute\u803B\xFA\u40FA\xF2\u1150r\u01E3\u37EA\0\u37EDy;\u445Eve;\u416D\u0100iy\u37F5\u37FArc\u803B\xFB\u40FB;\u4443\u0180abh\u3803\u3806\u380Br\xF2\u13ADlac;\u4171a\xF2\u13C3\u0100ir\u3813\u3818sht;\u697E;\uC000\u{1D532}rave\u803B\xF9\u40F9\u0161\u3827\u3831r\u0100lr\u382C\u382E\xBB\u0957\xBB\u1083lk;\u6580\u0100ct\u3839\u384D\u026F\u383F\0\0\u384Arn\u0100;e\u3845\u3846\u631Cr\xBB\u3846op;\u630Fri;\u65F8\u0100al\u3856\u385Acr;\u416B\u80BB\xA8\u0349\u0100gp\u3862\u3866on;\u4173f;\uC000\u{1D566}\u0300adhlsu\u114B\u3878\u387D\u1372\u3891\u38A0own\xE1\u13B3arpoon\u0100lr\u3888\u388Cef\xF4\u382Digh\xF4\u382Fi\u0180;hl\u3899\u389A\u389C\u43C5\xBB\u13FAon\xBB\u389Aparrows;\u61C8\u0180cit\u38B0\u38C4\u38C8\u026F\u38B6\0\0\u38C1rn\u0100;e\u38BC\u38BD\u631Dr\xBB\u38BDop;\u630Eng;\u416Fri;\u65F9cr;\uC000\u{1D4CA}\u0180dir\u38D9\u38DD\u38E2ot;\u62F0lde;\u4169i\u0100;f\u3730\u38E8\xBB\u1813\u0100am\u38EF\u38F2r\xF2\u38A8l\u803B\xFC\u40FCangle;\u69A7\u0780ABDacdeflnoprsz\u391C\u391F\u3929\u392D\u39B5\u39B8\u39BD\u39DF\u39E4\u39E8\u39F3\u39F9\u39FD\u3A01\u3A20r\xF2\u03F7ar\u0100;v\u3926\u3927\u6AE8;\u6AE9as\xE8\u03E1\u0100nr\u3932\u3937grt;\u699C\u0380eknprst\u34E3\u3946\u394B\u3952\u395D\u3964\u3996app\xE1\u2415othin\xE7\u1E96\u0180hir\u34EB\u2EC8\u3959op\xF4\u2FB5\u0100;h\u13B7\u3962\xEF\u318D\u0100iu\u3969\u396Dgm\xE1\u33B3\u0100bp\u3972\u3984setneq\u0100;q\u397D\u3980\uC000\u228A\uFE00;\uC000\u2ACB\uFE00setneq\u0100;q\u398F\u3992\uC000\u228B\uFE00;\uC000\u2ACC\uFE00\u0100hr\u399B\u399Fet\xE1\u369Ciangle\u0100lr\u39AA\u39AFeft\xBB\u0925ight\xBB\u1051y;\u4432ash\xBB\u1036\u0180elr\u39C4\u39D2\u39D7\u0180;be\u2DEA\u39CB\u39CFar;\u62BBq;\u625Alip;\u62EE\u0100bt\u39DC\u1468a\xF2\u1469r;\uC000\u{1D533}tr\xE9\u39AEsu\u0100bp\u39EF\u39F1\xBB\u0D1C\xBB\u0D59pf;\uC000\u{1D567}ro\xF0\u0EFBtr\xE9\u39B4\u0100cu\u3A06\u3A0Br;\uC000\u{1D4CB}\u0100bp\u3A10\u3A18n\u0100Ee\u3980\u3A16\xBB\u397En\u0100Ee\u3992\u3A1E\xBB\u3990igzag;\u699A\u0380cefoprs\u3A36\u3A3B\u3A56\u3A5B\u3A54\u3A61\u3A6Airc;\u4175\u0100di\u3A40\u3A51\u0100bg\u3A45\u3A49ar;\u6A5Fe\u0100;q\u15FA\u3A4F;\u6259erp;\u6118r;\uC000\u{1D534}pf;\uC000\u{1D568}\u0100;e\u1479\u3A66at\xE8\u1479cr;\uC000\u{1D4CC}\u0AE3\u178E\u3A87\0\u3A8B\0\u3A90\u3A9B\0\0\u3A9D\u3AA8\u3AAB\u3AAF\0\0\u3AC3\u3ACE\0\u3AD8\u17DC\u17DFtr\xE9\u17D1r;\uC000\u{1D535}\u0100Aa\u3A94\u3A97r\xF2\u03C3r\xF2\u09F6;\u43BE\u0100Aa\u3AA1\u3AA4r\xF2\u03B8r\xF2\u09EBa\xF0\u2713is;\u62FB\u0180dpt\u17A4\u3AB5\u3ABE\u0100fl\u3ABA\u17A9;\uC000\u{1D569}im\xE5\u17B2\u0100Aa\u3AC7\u3ACAr\xF2\u03CEr\xF2\u0A01\u0100cq\u3AD2\u17B8r;\uC000\u{1D4CD}\u0100pt\u17D6\u3ADCr\xE9\u17D4\u0400acefiosu\u3AF0\u3AFD\u3B08\u3B0C\u3B11\u3B15\u3B1B\u3B21c\u0100uy\u3AF6\u3AFBte\u803B\xFD\u40FD;\u444F\u0100iy\u3B02\u3B06rc;\u4177;\u444Bn\u803B\xA5\u40A5r;\uC000\u{1D536}cy;\u4457pf;\uC000\u{1D56A}cr;\uC000\u{1D4CE}\u0100cm\u3B26\u3B29y;\u444El\u803B\xFF\u40FF\u0500acdefhiosw\u3B42\u3B48\u3B54\u3B58\u3B64\u3B69\u3B6D\u3B74\u3B7A\u3B80cute;\u417A\u0100ay\u3B4D\u3B52ron;\u417E;\u4437ot;\u417C\u0100et\u3B5D\u3B61tr\xE6\u155Fa;\u43B6r;\uC000\u{1D537}cy;\u4436grarr;\u61DDpf;\uC000\u{1D56B}cr;\uC000\u{1D4CF}\u0100jn\u3B85\u3B87;\u600Dj;\u600C'.split("").map((c) => c.charCodeAt(0))
);

// node_modules/.pnpm/entities@6.0.1/node_modules/entities/dist/esm/decode-codepoint.js
var _a;
var decodeMap = /* @__PURE__ */ new Map([
  [0, 65533],
  // C1 Unicode control character reference replacements
  [128, 8364],
  [130, 8218],
  [131, 402],
  [132, 8222],
  [133, 8230],
  [134, 8224],
  [135, 8225],
  [136, 710],
  [137, 8240],
  [138, 352],
  [139, 8249],
  [140, 338],
  [142, 381],
  [145, 8216],
  [146, 8217],
  [147, 8220],
  [148, 8221],
  [149, 8226],
  [150, 8211],
  [151, 8212],
  [152, 732],
  [153, 8482],
  [154, 353],
  [155, 8250],
  [156, 339],
  [158, 382],
  [159, 376]
]);
var fromCodePoint = (
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition, n/no-unsupported-features/es-builtins
  (_a = String.fromCodePoint) !== null && _a !== void 0 ? _a : function(codePoint) {
    let output = "";
    if (codePoint > 65535) {
      codePoint -= 65536;
      output += String.fromCharCode(codePoint >>> 10 & 1023 | 55296);
      codePoint = 56320 | codePoint & 1023;
    }
    output += String.fromCharCode(codePoint);
    return output;
  }
);
function replaceCodePoint(codePoint) {
  var _a2;
  if (codePoint >= 55296 && codePoint <= 57343 || codePoint > 1114111) {
    return 65533;
  }
  return (_a2 = decodeMap.get(codePoint)) !== null && _a2 !== void 0 ? _a2 : codePoint;
}

// node_modules/.pnpm/entities@6.0.1/node_modules/entities/dist/esm/decode.js
var CharCodes;
(function(CharCodes2) {
  CharCodes2[CharCodes2["NUM"] = 35] = "NUM";
  CharCodes2[CharCodes2["SEMI"] = 59] = "SEMI";
  CharCodes2[CharCodes2["EQUALS"] = 61] = "EQUALS";
  CharCodes2[CharCodes2["ZERO"] = 48] = "ZERO";
  CharCodes2[CharCodes2["NINE"] = 57] = "NINE";
  CharCodes2[CharCodes2["LOWER_A"] = 97] = "LOWER_A";
  CharCodes2[CharCodes2["LOWER_F"] = 102] = "LOWER_F";
  CharCodes2[CharCodes2["LOWER_X"] = 120] = "LOWER_X";
  CharCodes2[CharCodes2["LOWER_Z"] = 122] = "LOWER_Z";
  CharCodes2[CharCodes2["UPPER_A"] = 65] = "UPPER_A";
  CharCodes2[CharCodes2["UPPER_F"] = 70] = "UPPER_F";
  CharCodes2[CharCodes2["UPPER_Z"] = 90] = "UPPER_Z";
})(CharCodes || (CharCodes = {}));
var TO_LOWER_BIT = 32;
var BinTrieFlags;
(function(BinTrieFlags2) {
  BinTrieFlags2[BinTrieFlags2["VALUE_LENGTH"] = 49152] = "VALUE_LENGTH";
  BinTrieFlags2[BinTrieFlags2["BRANCH_LENGTH"] = 16256] = "BRANCH_LENGTH";
  BinTrieFlags2[BinTrieFlags2["JUMP_TABLE"] = 127] = "JUMP_TABLE";
})(BinTrieFlags || (BinTrieFlags = {}));
function isNumber(code) {
  return code >= CharCodes.ZERO && code <= CharCodes.NINE;
}
function isHexadecimalCharacter(code) {
  return code >= CharCodes.UPPER_A && code <= CharCodes.UPPER_F || code >= CharCodes.LOWER_A && code <= CharCodes.LOWER_F;
}
function isAsciiAlphaNumeric(code) {
  return code >= CharCodes.UPPER_A && code <= CharCodes.UPPER_Z || code >= CharCodes.LOWER_A && code <= CharCodes.LOWER_Z || isNumber(code);
}
function isEntityInAttributeInvalidEnd(code) {
  return code === CharCodes.EQUALS || isAsciiAlphaNumeric(code);
}
var EntityDecoderState;
(function(EntityDecoderState2) {
  EntityDecoderState2[EntityDecoderState2["EntityStart"] = 0] = "EntityStart";
  EntityDecoderState2[EntityDecoderState2["NumericStart"] = 1] = "NumericStart";
  EntityDecoderState2[EntityDecoderState2["NumericDecimal"] = 2] = "NumericDecimal";
  EntityDecoderState2[EntityDecoderState2["NumericHex"] = 3] = "NumericHex";
  EntityDecoderState2[EntityDecoderState2["NamedEntity"] = 4] = "NamedEntity";
})(EntityDecoderState || (EntityDecoderState = {}));
var DecodingMode;
(function(DecodingMode2) {
  DecodingMode2[DecodingMode2["Legacy"] = 0] = "Legacy";
  DecodingMode2[DecodingMode2["Strict"] = 1] = "Strict";
  DecodingMode2[DecodingMode2["Attribute"] = 2] = "Attribute";
})(DecodingMode || (DecodingMode = {}));
var EntityDecoder = class {
  constructor(decodeTree, emitCodePoint, errors) {
    this.decodeTree = decodeTree;
    this.emitCodePoint = emitCodePoint;
    this.errors = errors;
    this.state = EntityDecoderState.EntityStart;
    this.consumed = 1;
    this.result = 0;
    this.treeIndex = 0;
    this.excess = 1;
    this.decodeMode = DecodingMode.Strict;
  }
  /** Resets the instance to make it reusable. */
  startEntity(decodeMode) {
    this.decodeMode = decodeMode;
    this.state = EntityDecoderState.EntityStart;
    this.result = 0;
    this.treeIndex = 0;
    this.excess = 1;
    this.consumed = 1;
  }
  /**
   * Write an entity to the decoder. This can be called multiple times with partial entities.
   * If the entity is incomplete, the decoder will return -1.
   *
   * Mirrors the implementation of `getDecoder`, but with the ability to stop decoding if the
   * entity is incomplete, and resume when the next string is written.
   *
   * @param input The string containing the entity (or a continuation of the entity).
   * @param offset The offset at which the entity begins. Should be 0 if this is not the first call.
   * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
   */
  write(input, offset) {
    switch (this.state) {
      case EntityDecoderState.EntityStart: {
        if (input.charCodeAt(offset) === CharCodes.NUM) {
          this.state = EntityDecoderState.NumericStart;
          this.consumed += 1;
          return this.stateNumericStart(input, offset + 1);
        }
        this.state = EntityDecoderState.NamedEntity;
        return this.stateNamedEntity(input, offset);
      }
      case EntityDecoderState.NumericStart: {
        return this.stateNumericStart(input, offset);
      }
      case EntityDecoderState.NumericDecimal: {
        return this.stateNumericDecimal(input, offset);
      }
      case EntityDecoderState.NumericHex: {
        return this.stateNumericHex(input, offset);
      }
      case EntityDecoderState.NamedEntity: {
        return this.stateNamedEntity(input, offset);
      }
    }
  }
  /**
   * Switches between the numeric decimal and hexadecimal states.
   *
   * Equivalent to the `Numeric character reference state` in the HTML spec.
   *
   * @param input The string containing the entity (or a continuation of the entity).
   * @param offset The current offset.
   * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
   */
  stateNumericStart(input, offset) {
    if (offset >= input.length) {
      return -1;
    }
    if ((input.charCodeAt(offset) | TO_LOWER_BIT) === CharCodes.LOWER_X) {
      this.state = EntityDecoderState.NumericHex;
      this.consumed += 1;
      return this.stateNumericHex(input, offset + 1);
    }
    this.state = EntityDecoderState.NumericDecimal;
    return this.stateNumericDecimal(input, offset);
  }
  addToNumericResult(input, start, end, base) {
    if (start !== end) {
      const digitCount = end - start;
      this.result = this.result * Math.pow(base, digitCount) + Number.parseInt(input.substr(start, digitCount), base);
      this.consumed += digitCount;
    }
  }
  /**
   * Parses a hexadecimal numeric entity.
   *
   * Equivalent to the `Hexademical character reference state` in the HTML spec.
   *
   * @param input The string containing the entity (or a continuation of the entity).
   * @param offset The current offset.
   * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
   */
  stateNumericHex(input, offset) {
    const startIndex = offset;
    while (offset < input.length) {
      const char = input.charCodeAt(offset);
      if (isNumber(char) || isHexadecimalCharacter(char)) {
        offset += 1;
      } else {
        this.addToNumericResult(input, startIndex, offset, 16);
        return this.emitNumericEntity(char, 3);
      }
    }
    this.addToNumericResult(input, startIndex, offset, 16);
    return -1;
  }
  /**
   * Parses a decimal numeric entity.
   *
   * Equivalent to the `Decimal character reference state` in the HTML spec.
   *
   * @param input The string containing the entity (or a continuation of the entity).
   * @param offset The current offset.
   * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
   */
  stateNumericDecimal(input, offset) {
    const startIndex = offset;
    while (offset < input.length) {
      const char = input.charCodeAt(offset);
      if (isNumber(char)) {
        offset += 1;
      } else {
        this.addToNumericResult(input, startIndex, offset, 10);
        return this.emitNumericEntity(char, 2);
      }
    }
    this.addToNumericResult(input, startIndex, offset, 10);
    return -1;
  }
  /**
   * Validate and emit a numeric entity.
   *
   * Implements the logic from the `Hexademical character reference start
   * state` and `Numeric character reference end state` in the HTML spec.
   *
   * @param lastCp The last code point of the entity. Used to see if the
   *               entity was terminated with a semicolon.
   * @param expectedLength The minimum number of characters that should be
   *                       consumed. Used to validate that at least one digit
   *                       was consumed.
   * @returns The number of characters that were consumed.
   */
  emitNumericEntity(lastCp, expectedLength) {
    var _a2;
    if (this.consumed <= expectedLength) {
      (_a2 = this.errors) === null || _a2 === void 0 ? void 0 : _a2.absenceOfDigitsInNumericCharacterReference(this.consumed);
      return 0;
    }
    if (lastCp === CharCodes.SEMI) {
      this.consumed += 1;
    } else if (this.decodeMode === DecodingMode.Strict) {
      return 0;
    }
    this.emitCodePoint(replaceCodePoint(this.result), this.consumed);
    if (this.errors) {
      if (lastCp !== CharCodes.SEMI) {
        this.errors.missingSemicolonAfterCharacterReference();
      }
      this.errors.validateNumericCharacterReference(this.result);
    }
    return this.consumed;
  }
  /**
   * Parses a named entity.
   *
   * Equivalent to the `Named character reference state` in the HTML spec.
   *
   * @param input The string containing the entity (or a continuation of the entity).
   * @param offset The current offset.
   * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
   */
  stateNamedEntity(input, offset) {
    const { decodeTree } = this;
    let current = decodeTree[this.treeIndex];
    let valueLength = (current & BinTrieFlags.VALUE_LENGTH) >> 14;
    for (; offset < input.length; offset++, this.excess++) {
      const char = input.charCodeAt(offset);
      this.treeIndex = determineBranch(decodeTree, current, this.treeIndex + Math.max(1, valueLength), char);
      if (this.treeIndex < 0) {
        return this.result === 0 || // If we are parsing an attribute
        this.decodeMode === DecodingMode.Attribute && // We shouldn't have consumed any characters after the entity,
        (valueLength === 0 || // And there should be no invalid characters.
        isEntityInAttributeInvalidEnd(char)) ? 0 : this.emitNotTerminatedNamedEntity();
      }
      current = decodeTree[this.treeIndex];
      valueLength = (current & BinTrieFlags.VALUE_LENGTH) >> 14;
      if (valueLength !== 0) {
        if (char === CharCodes.SEMI) {
          return this.emitNamedEntityData(this.treeIndex, valueLength, this.consumed + this.excess);
        }
        if (this.decodeMode !== DecodingMode.Strict) {
          this.result = this.treeIndex;
          this.consumed += this.excess;
          this.excess = 0;
        }
      }
    }
    return -1;
  }
  /**
   * Emit a named entity that was not terminated with a semicolon.
   *
   * @returns The number of characters consumed.
   */
  emitNotTerminatedNamedEntity() {
    var _a2;
    const { result, decodeTree } = this;
    const valueLength = (decodeTree[result] & BinTrieFlags.VALUE_LENGTH) >> 14;
    this.emitNamedEntityData(result, valueLength, this.consumed);
    (_a2 = this.errors) === null || _a2 === void 0 ? void 0 : _a2.missingSemicolonAfterCharacterReference();
    return this.consumed;
  }
  /**
   * Emit a named entity.
   *
   * @param result The index of the entity in the decode tree.
   * @param valueLength The number of bytes in the entity.
   * @param consumed The number of characters consumed.
   *
   * @returns The number of characters consumed.
   */
  emitNamedEntityData(result, valueLength, consumed) {
    const { decodeTree } = this;
    this.emitCodePoint(valueLength === 1 ? decodeTree[result] & ~BinTrieFlags.VALUE_LENGTH : decodeTree[result + 1], consumed);
    if (valueLength === 3) {
      this.emitCodePoint(decodeTree[result + 2], consumed);
    }
    return consumed;
  }
  /**
   * Signal to the parser that the end of the input was reached.
   *
   * Remaining data will be emitted and relevant errors will be produced.
   *
   * @returns The number of characters consumed.
   */
  end() {
    var _a2;
    switch (this.state) {
      case EntityDecoderState.NamedEntity: {
        return this.result !== 0 && (this.decodeMode !== DecodingMode.Attribute || this.result === this.treeIndex) ? this.emitNotTerminatedNamedEntity() : 0;
      }
      // Otherwise, emit a numeric entity if we have one.
      case EntityDecoderState.NumericDecimal: {
        return this.emitNumericEntity(0, 2);
      }
      case EntityDecoderState.NumericHex: {
        return this.emitNumericEntity(0, 3);
      }
      case EntityDecoderState.NumericStart: {
        (_a2 = this.errors) === null || _a2 === void 0 ? void 0 : _a2.absenceOfDigitsInNumericCharacterReference(this.consumed);
        return 0;
      }
      case EntityDecoderState.EntityStart: {
        return 0;
      }
    }
  }
};
function getDecoder(decodeTree) {
  let returnValue = "";
  const decoder = new EntityDecoder(decodeTree, (data) => returnValue += fromCodePoint(data));
  return function decodeWithTrie(input, decodeMode) {
    let lastIndex = 0;
    let offset = 0;
    while ((offset = input.indexOf("&", offset)) >= 0) {
      returnValue += input.slice(lastIndex, offset);
      decoder.startEntity(decodeMode);
      const length = decoder.write(
        input,
        // Skip the "&"
        offset + 1
      );
      if (length < 0) {
        lastIndex = offset + decoder.end();
        break;
      }
      lastIndex = offset + length;
      offset = length === 0 ? lastIndex + 1 : lastIndex;
    }
    const result = returnValue + input.slice(lastIndex);
    returnValue = "";
    return result;
  };
}
function determineBranch(decodeTree, current, nodeIndex, char) {
  const branchCount = (current & BinTrieFlags.BRANCH_LENGTH) >> 7;
  const jumpOffset = current & BinTrieFlags.JUMP_TABLE;
  if (branchCount === 0) {
    return jumpOffset !== 0 && char === jumpOffset ? nodeIndex : -1;
  }
  if (jumpOffset) {
    const value = char - jumpOffset;
    return value < 0 || value >= branchCount ? -1 : decodeTree[nodeIndex + value] - 1;
  }
  let lo = nodeIndex;
  let hi = lo + branchCount - 1;
  while (lo <= hi) {
    const mid = lo + hi >>> 1;
    const midValue = decodeTree[mid];
    if (midValue < char) {
      lo = mid + 1;
    } else if (midValue > char) {
      hi = mid - 1;
    } else {
      return decodeTree[mid + branchCount];
    }
  }
  return -1;
}
var htmlDecoder = /* @__PURE__ */ getDecoder(htmlDecodeTree);
function decodeHTMLStrict(htmlString) {
  return htmlDecoder(htmlString, DecodingMode.Strict);
}

// src/core/common-words.ts
var common = new Set(`
a abhorrence abilities able abode abominable about above abroad absence absent absolute absolutely absurd
accent accept acceptable acceptance accepted access accessibility accessible accident accidentally
accompanied accomplished accomplishments according accordingly account accounts accused accustomed
acknowledge acknowledged acknowledgment acquaintance acquainted across act acted acting action actions
active activity actual actually acute acutely add added adding addition address addressed addresses
addressing adds admin admirable admiration admire admired admit admitted advance advanced advantage
advantages adventure adventures advertisement advice advisable advise affair affairs affect affected
affection affectionate affections afford afforded afraid after afternoon afterwards again against age
agent agents agitated agitation ago agree agreeable agreed ai aid air alacrity alarm alarmed alarming
alive all allow allowance allowed allowing alluded allusion almost alone along aloud already also altar
alteration altered although altogether always am amazement amends amiable amid among amongst amount amuse
amused amusement amusing an analysis analytics analyze and anger angle angry animal animated announce
announced another answer answered answering anxiety anxious any anybody anyone anything apartment api
apis apologize apology app apparently appear appearance appeared appearing appears application
applications applied apply applying appointment apprehension approach approached approaching approbation
approve apps architecture archive archives are argument arguments arise arisen arising arm armchair arms
army arose around arranged arrangement array arrays arrest arrested arrival arrived art article articles
as ascended ashamed aside ask asked asking asleep aspect assembled assembly assert assets assist
assistance assistant assistants assisted assume assurance assurances assure assured assuring astonished
astonishment at ate attached attachment attack attacked attempt attempted attempting attempts attend
attended attending attention attentions attentive attracted attractions attributed audio aunt auth
authentication author authority authorization automate automated automation averse avoid awake awakened
aware away awful awkward bachelor back backed backend backup backups backward bad bag ball balls band
bank banker bar bare barred basic basics batch be bear bearing bears beat beaten beauties beautiful
beauty became because become becomes bed bedroom been before beg began beggar begged begging begin
beginning begins begun behaved behaviour behind being belief believe believed believing bell belonged
belongs below beneath benefit bent beside besides best bestow bestowed betrayed better between beyond big
bill bird birds birth bit bitter bitterness black blame bless blind blinds blood blow blue blush blushed
board boards boast body bonnet book books boot boots bore born borne bot both bots bottom bought bound
bow bowed box boxes boy brain branch branches brandy brave break breakfast breaking breast breath
breathing bred breeding bricks bride bridegroom bridge briefly bright brightly brilliant bring bringing
brings broad broke broken brother brought brow brown browser browsers bug bugs build builders building
builds built bundle bundles bureau buried burned burning burst bushes busiest business busy but buttoned
buy by bye cab cabman cache caching calendar call called calling calm came camera camp can cannot cap
capable capital carbuncle card cards care cared careful carefully carriage carriages carried carry
carrying cart case cases cast catch caught cause caused causes cd ceased ceiling cellar censure centre
century ceremony certain certainly certainty chain chair chaise chamber chance change changed changes
character characteristic characteristics characters charge charged charm charming charms chase chat
chatbot chats check checked checking checklist checks cheeks cheerful cheerfulness cheetah chest chief
chiefly child children chin choice choose chooses chose chosen chuckled church ci cigar cigars circle
circumstance circumstances city civil civilities civility clad claim claims clay clean clear cleared
clearing clearly clergyman clever cli client clients cloak clock close closed closely closing cloth
clothes cloud clouds club clue coach coachman coat cocked code coder coders codes coding coffee cold
coldly collar collection colonel colour coloured column come comes comfort comfortable coming command
commands commendation commission commit commits committed common commonplace communicate communicated
communication companion companions company comparatively compared comparison compassion compelled
competition compile compiler complacency complain complaisance complete completed completely complexion
compliment compliments component components composed composure comprehend conceal concealed conceit
conceited conceive concern concerned concerning concerns conclude concluded conclusion conclusions
condescended condescension condition conditions conduct confess confessed confession confidence config
configuration configurations configure confined confused confusion congratulate congratulations
conjecture conjectured connected connection connections conscience conscious consciousness consent
consequence consequently consider considerable considerably consideration considered considering
consolation console constant construction consult consulting contain contained contemplation contempt
content contents context contexts continually continue continued contrary contrast control controls
convenience convenient conversation conversations converse conveyed conviction convince convinced cooking
cool cord core corner coroner coronet corps correct correspondence corridor cost costs couch could
countenance country county couple courage course court courtesy cousin cousins cover covered create
created creation creative creature credit cried crime criminal cripple critical crop cross crossed crowd
crowded cruel cruelly cruelty cry css csv cunning cup curiosity curious curled custom customer cut dad
daily dance danced dances dancing danger dangerous dare dared daring dark darkness dashboard dashed data
database databases date dated dates daughter daughters day days de dead deadly deal dear dearest death
debt debts debug debugger debugging deceive deceived decide decided decidedly declaration declare
declared decline declined deduce deduced deduction deed deep deeper deepest deeply defect defects
deference deficient definite degree delay delayed delicacy delicate delight delighted delightful demo
demos den denial denied deny departure depend depended dependence deploy deployment deployments deprived
descended descending describe described description deserted deserve deserved design designed designer
designs desirable desire desired desirous desktop despair desperate destined destroyed detail details
detective determine determined dev developer developers development device devices devil devoted dialogue
did didn die died difference different differently difficult difficulty diffidence digital dignity dim
dimly dine dined dining dinner direct directed direction directions directly directories directory dirty
disadvantage disagreeable disappearance disappeared disappointed disappointment disapprobation
discoloured discourse discover discovered discovery discretion discuss discussion disdain disgrace
disgraceful disguise disgust dish dislike disliked dismissed display displayed displeasure disposed
disposition dissatisfied distance distant distinct distinction distinctly distinguish distinguished
distress distressed distressing disturb disturbance disturbed divided do doc docs doctor document
documentation documents does dog doing domain domestic don done door doors double doubt doubted doubtless
doubts down download downloads downstairs dozen draft dragged draw drawer drawing drawn dread dreaded
dreadful dream dress dressed dressing drew dried drink drive driven driver driving drop dropped drove
drug due dull during dust duties duty dwelling dwelt dying each eager eagerly eagerness ear earlier
earliest early earn earnest earnestly ears earth ease easier easily east easy eat economy edge edit
editing editor editors education effect effects effort efforts eight either elapsed elder elderly eldest
elegance elegant eleven eligible elopement else elsewhere email embarrassed embarrassment emerged emotion
employed employment empty encourage encouraged encouragement encouraging end endeavour endeavoured
endeavouring endeavours ended endured enemy energetic energy engage engaged engagement engagements
engaging engine engineer engines engrossed enjoy enjoyment enough entail entailed enter entered entering
entertain entertained entertainment entirely entrance entreat entreaties entreaty enumerating envelope
environment environments equal equally errand error errors escape escaped especially essential
established establishment estate estates esteem esteemed estimation even evening evenings event events
eventually ever every everybody everyone everything evidence evident evidently evil evils exact exactly
examination examine examined examining example examples exceedingly excellent except excessive
excessively excited excitement exclaimed excuse execution exercise exertion existence expect expectation
expectations expected expecting expedition expense expenses experience experienced experiment experiments
explain explained explaining explanation export expose exposed exposing exposure express expressed
expressing expression expressions extended extension extensions extent extraordinary extreme extremely
eye eyes face faced fact facts fail failed faint fainted fair fairly fall fallen falling false falsehood
familiar families family fancied fancies fancy fantastic far fare farm farther fashion fast fastened fat
fate father fault faults favour favourable favourite fear feared fearful fears feature features fee
feedback feel feeling feelings feet felicity fell fellow felt female fetch few field fields fierce
fifteen fifty fight figure figures file files fill filled filter filters final finally find finding finds
fine finer finger fingers finish finished fire fireplace firm first fish fishing fit fitted five fix
fixed fixes fixing flatter flattered flew flight flirting floor flow flows fly flying focus folded folder
folders folk follow followed following follows folly fond font fonts fool foolish foot footing for
forbearance forbid force forced forehead foresight forever forget forgive forgot forgotten form formal
format formatting formed former formerly formidable forming forms forth fortnight fortunate fortune forty
forward foul found founded four fourteen fourth framework frameworks free freedom freely frequent
frequently fresh friend friendly friends friendship frightened frock from front frontend frost full
fuller fully fun function functions funny furnish furnished furniture further future gain gained
gallantry gallery game games gang garden gas gasped gate gather gathered gave gaze gazed gazing geese
gems general generally generation generator generic generous genius gentle gentleman gentlemanlike
gentlemen gently gesture get gets getting gigantic gipsies girl girls git give given gives giving glad
glance glanced glancing glass glasses glimpse global gloom glove go goes going gold golden gone good
goodness goose got governess gown gracious gradually graph graphics grasp grasped grass grateful
gratefully gratified gratifying gratitude grave gravel gravely gravity great greater greatest greatly
green grew grey grief grieved grievous grip grizzled groom ground grounds group grow growing grown guard
guarded guess guessed guest guide guides guilt guilty guinea gun habit habits had hair half hall hand
handed handkerchief hands handsome hanging hansom happen happened happens happiest happily happiness
happy hard hardened hardly harm has haste hastened hastily hasty hat hate hated have having he head
headed heads headstrong health hear heard hearing heart heartily hearty heaven heavens heavily heavy
heels height heightened held help helper helpers her here hers herself hesitated hesitation hide high
higher highest highly hills him himself hint his history hold holder holding hole home honour honourable
honoured hope hoped hopeless hopes hoping horrible horrid horror horse horses host hosting hot hotel hour
hours house household housekeeper houses how however html http https huge human humanity humble humility
humour humoured hundred hung hunting hurried hurriedly hurry hurrying hurt husband hydraulic i icon icons
idea ideas idle if ignorance ignorant ill image images imaginary imagination imagine imagined immediate
immediately immense impatience impatient impatiently impertinence impertinent import importance important
imports impossible impressed impression improbable impropriety improved improvement improvements
imprudence imprudent impulse in incapable incident incidents inclination inclined income inconvenience
increase increased increasing incredulity indebted indeed independence independent index indexing
indicated indifference indifferent indignation induce inducement indulge indulgence inferences inferior
infinitely influence info inform information informed initials injured injuries injury injustice ink inn
innocence innocent input inputs inquire inquired inquiries inquiring inquiry insensibility inside insist
inspection inspector install installation instance instant instantly instead instructions instrument
insufficient integration integrations intelligence intelligent intended intending intention intentions
intercourse interest interested interesting interface interfaces interfere interference internet
interrupt interrupted interruption intervals interview intimacy intimate into introduce introduced
introducing introduction intrusion invaluable invariably invent investigation invitation invite invited
iron is issue issues it its itself jacket java javascript jealousy jewel job jobs join joined joining
joke joking journey joy js json judge judged judgment jury just justice justified justify keen keenest
keenly keep keeper keeping keeps kept key keys keyword keywords killed kind kindly kindness kingdom kit
kitchen kits knee knees knew know knowing knowledge known knows labour lad ladies lady laid lamp land
landlord lane language languages lantern lap large larger largest last late lately later latter laugh
laughed laughing laughter law lawn lawyer lay laying layout layouts lead leading leads leaned leaning
learn learned learning learnt least leather leave leaves leaving led left leg legal legs leisure length
lens less lest let letter letters letting liberal liberty libraries library lie lies life light like
liked likelihood likely likes likewise limbs limits line lined lines link links lip lips list listen
listened listening lists lit little live lived lively lives living local lock locked lodge lodgings log
logging login logs lonely long longed longer look looked looking looks loose lose loss lost lot loud
loudly lounging love loved lovely lover lovers loves loving low lower luck lucky lunch lying machine
machines mad madam made maid maiden main make makes making mamma man manage managed management manager
manner manners mantelpiece many map maps mark markdown marked market marks marriage married marry
marrying mask massive master match material materially matrimony matter matters may me mean meaning means
meant meantime meanwhile measure measures media medical meet meeting melancholy member memory men mend
mention mentioned mentioning menu mercenary mere merely merit merry message messages messaging met metal
metallic method methods metrics middle midnight might mile miles militia milk mind minds mine minor
minute minutely minutes miserable misery misfortune misfortunes miss missed missing mistake mistaken
mistress mixed mixture mobile mode model models modern modesty module modules moment momentary moments
money month months moral more moreover morning morrow mortification mortified mortifying most mother
motion motive motives mouth move moved moving much mud murder murderer murmured music must mutual my
myself mysterious mystery name named names narrative narrow natural naturally nature natured nay near
nearer nearest nearly neat necessarily necessary necessity neck need needed neglect neighbour
neighbourhood neighbouring neighbours neither nephew nerves nervous network never new newly news
newspaper next nice nicely niece nieces night nine no noble nobody node noise none nonsense nor north
nose not note notes nothing notice noticed notification notifications notion novel novels novelty now
number numerous obeyed object objection objections objects obligation obligations oblige obliged obliging
observation observe observed observer observing obstinate obtained obvious occasion occasional
occasionally occasions occupation occupied occur occurred occurrences odd of off offence offended offer
offered offers office officer officers offices official often old older on once one ones online only onto
open opened opening openly opinion opinions opium opportunity opposed opposite or orange order ordered
orders ordinary original other others otherwise ought our ourselves out output outside over overcome owe
owed own owner paced pack package packages page pages paid pain painful pains paint pair pale palm panel
papa paper papers pardon parents parish park parlour parser parsing parsonage part parted partial
partiality particular particularly particulars parties parting partner parts party pass passage passed
passing passion past path patience patient patroness pattern patterns pause paused pavement pawnbroker
pay paying peace peculiar peeped pen pennies people perceive perceived perfect perfectly perform
performance performed perhaps period permission perplexity person persona personal personas persons
persuade persuaded persuasion perverseness pew philosophy photo photograph photos pianoforte picked
picture piece pipe pips pistol pitch pitiable pity place placed places plain plainly plan planning plans
plantation platform platforms play playing pleasant please pleased pleasing pleasure pleasures plenty
plot plugin plugins plumber pocket pockets point pointed pointing points poison police polite politeness
pool poor popular portion position positive possess possession possibility possible possibly post posts
pounds power powerful powers practical practice praise pray precaution preceding precious prefer
preference prejudice premises prepare prepared preparing presence present presentation presented
presently presents preserve preserved press pressed pressing presume presumption pretend pretensions
pretty prevailed prevent prevented preview previous price pride principal principally principle print
printed printing prison prisoner private probability probable probably problem problems proceed proceeded
proceeding process processes processing produce produced product production productivity products
profession professional professions profile program programming programs progress project projects
promise promised promises promising prompt prompts pronounce pronounced proof proper properly property
proportion proposal proposals propose proposed proprietor propriety prospect protested protesting
prototype prototypes protruding proud prove proved provide provided provoke provoked public publish pull
pulled punishment purchase purpose purposely pursue pursued pursuit pushed put putting puzzled python
qualities quality quarrel quarrelling quarter quarters queries query quest question questioning questions
queue quick quickly quiet quietly quit quite quitted quitting rage rain raise raised raising ran rang
rank rapid rapidity rapidly raptures rat rate rather rational rattle rattled reach reached reaching read
reader readily reading readme ready real really reason reasonable reasoner reasoning reasons recall
recalled receive received receiving recent reception recognised recollect recollected recollecting
recollection recollections recommend recommended record records recover recovered recovering red reduced
refactor refactoring reference referred reflect reflection reflections refreshment refusal refuse refused
refusing regard regiment regret regretted regular rejected rejoice rejoiced relate related relating
relation relations relationship relative release releases relief relieved rely remain remained remaining
remains remark remarkable remarkably remarked remarks remember remembered reminded removal remove removed
rendered renewal renewed repeat repeated repeatedly repeating replied reply report reports represent
represented reproach reputation request requests required requiring research resemblance resentment
reserve reserved residence resigned resist resolution resolved resolving respect respectability
respectable respects response responses rest restraint result results retained retired return returned
returning returns revealed review reviewing reviews revolver reward rich rid ridicule right ring rise
risen rising risk river road roads robbery rolled romantic roof room rooms rope rose rough round roused
route routes row rude ruin rule run running runs rush rushed rushing sacrifice sad safe safely safety
said sake salary salesman sallow same sample samples sandbox sank sat satisfaction satisfactory satisfied
satisfy save saved saving saw say saying says scandal scarcely scattered scene scenes scent scheme
schemes school scoundrel scream screamed screen script scripts scruples sea search season seat seated
second secrecy secret secure secured security see seeing seek seeking seem seemed seems seen sees seized
seldom self selfish sell send sense senses sensible sent sentence sentiment sentiments separate separated
separation series serious seriously servant servants serve served server servers service services session
sessions set settings settle settled settling setup seven several severe sex shade shadow shake shaken
shaking shall shame shape share shared sharing sharp shattered she sheet shelf shell shining ship shire
shirt shock shocked shocking shoes shone shook shop short shortly shot should shoulder shoulders shouted
show showed showing shown shows shrieked shrugged shut shutters sick side sideboard sides sight sign
signal signature signs silence silent silently silk sill silly similar simple since sincere sincerely
sing single singular sinister sink sinking sir sister sisters sit site sites sitting situated situation
six sixteen size sketch skill sleep sleeve sleeves slept slight slightly slip slipped slow slowly sly
small smallest smell smile smiled smiles smiling smoke snake sneer snow so society sofa softened software
sold sole solely solemn solemnity solicitude solid solution solve solved some somebody someone something
sometimes somewhat somewhere son song soon sooner sorrow sorry sort sought soul sound sounds source
sources south sovereign space spare spared speak speaking speaks special speech speedily spend spending
spent spirit spirits spite splendid spoke spoken sport spot sprang spread spring springing sql square
stable stack stage staggered stains stair stairs stand standard standards standing stands stared staring
start started starter starting startled stat state stated stately statement station statistics stats
status stay stayed staying steady step stepfather stepped steps steward stick still stirring stock stone
stones stood stop stopped storage story stout straight strange stranger strangers stream street streets
strength stretched strike striking strong stronger strongly struck struggle struggled study studying
stupidity style styles subject subjects submit submitted subtle succeed succeeded success successful such
sudden suddenly suffer suffered sufficient sufficiently suggest suggested suggestive suicide suit suited
sum summary summer summoned summons sun sundial sunk superior supper supply support suppose supposed
supposing supposition sure surely surprise surprised suspect suspected suspense suspicion suspicions
suspicious swear sweet sweetness swept swiftly swinging syllable sympathy symptom sync system systems
table tables tail take taken takes taking talents talk talked talking tall tapping task tasks taste
taught tea teach team teams tears teasing teeth telegram tell telling temper tempered template templates
temptation tempted ten tender terminal terms terrible terribly terror test testing tests text than thank
thanked thankful thanking thanks that the their them theme themes themselves then theories theory there
therefore these they thick thief thin thing things think thinking thinks third thirty this thither
thoroughly those though thought thoughts thousand threatened three threw throat through throw throwing
thrown thrust thumb thus tickets tide tie tied till time times tint tinted tips tired to tobacco together
token tokens told tolerable tolerably tone tongue too took tool toolkit tools top topic topics tore
tossed totally touch touched tour towards town trace traced traces track tracker tracking tracks trade
tragedy train training tranquillity translation trap travelled travellers travelling treasure treat
treated treatment tree trees trick tried trifle trifling triumph trivial trouble trousers true truly
trust trusted truth try trying ts turn turned turning tut twelve twelvemonth twenty twice twisted two
type types typescript typewritten ui ulster unable unaffected uncertain uncivil uncle uncomfortable
uncommon uncommonly under understand understanding understood undoubtedly uneasiness uneasy unexpected
unfolded unfortunate unfortunately unhappy unique unit unite united unjust unknown unless unlike unlikely
unlocked unlucky unnatural unnecessary unpleasant unreasonable until unusual unwelcome unwilling up
update updates upon upper upstairs urged us use used useful useless user users using usual usually
utilities utility utmost utter uttered utterly ux vacancy vacant vague vain validation valuable value
valued vanish vanished vanity varied variety various veil ventilator venture ventured verdict version
versions very vestibule vexation vexed vice victim video videos view viewer views village villain
violence violent violently virtue visible visit visited visiting visitor visitors visits visual voice
volume voluntarily vulgar waistcoat wait waited waiter waiting walk walked walking walks wall walls
wander wandered wandering want wanted wanting wants warm warmly warmth warn warning was watch watched
watching water way ways we weak weakness wealth weapon wear weary weather web website websites wedding
week weeks weight welcome welcomed welfare well went were west wet what whatever wheels when whence
whenever where wherever whether which while whiskers whisper whispered whist whistle white who whole
wholly whom whose why wide wife wild will willing willingly wind winding window windows wine wing winter
wise wisely wisest wish wished wishes wishing wit with withdrew within without witness woman women won
wonder wondered wonderful wonderfully wondering wood wooden woods word words wore work worked workflow
workflows working workspace workspaces world worn worse worst worth worthy would wouldn wound wretched
wrist write writer writing written wrong wrote yard yards year yearbook years yellow yes yesterday yet
you young younger youngest your yours yourself yourselves youth
`.trim().split(/\s+/));
function projectTokens(label) {
  return label.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").toLowerCase().split(/[-_./\s]+/).filter(Boolean);
}
function commonWord(word) {
  return common.has(word.toLowerCase());
}

// src/core/public-guard.ts
var sensitiveWords = [
  "health",
  "medical",
  "diagnosis",
  "therapy",
  "medication",
  "legal",
  "lawyer",
  "lawsuit",
  "divorce",
  "diagnoses",
  "therapies",
  "medications",
  "lawyers",
  "lawsuits",
  "divorces",
  "finance",
  "financial",
  "salary",
  "debt",
  "bank",
  "employer",
  "client",
  "relationship",
  "dating",
  "pregnancy",
  "finances",
  "salaries",
  "debts",
  "banks",
  "banking",
  "employers",
  "clients",
  "relationships",
  "pregnancies",
  "money",
  "loan",
  "loans",
  "tax",
  "taxes"
];
function guardContext(s, e, hidden) {
  return {
    projectLabels: [.../* @__PURE__ */ new Set([
      ...s.projects.map((p) => p.label),
      ...Object.keys(s.cost.byProject),
      s.longestSession.project ?? ""
    ])],
    extraTerms: [...hidden, ...e?.topics.flatMap((t) => [t.label, ...t.match.filter((word) => !commonWord(word))]) ?? []]
  };
}
var lookalikes = /* @__PURE__ */ new Map();
for (const [latin, variants] of Object.entries({
  a: "\u0430\u03B1",
  b: "\u0432\u03B2",
  c: "\u0441\u03F2",
  d: "\u0501",
  e: "\u0435\u03B5",
  h: "\u043D\u03B7",
  i: "\u0456\u03B9",
  j: "\u0458",
  k: "\u043A\u03BA",
  l: "\u04CF",
  m: "\u043C\u03BC",
  n: "\u043F",
  o: "\u043E\u03BF",
  p: "\u0440\u03C1",
  s: "\u0455",
  t: "\u0442\u03C4",
  v: "\u03BD",
  x: "\u0445\u03C7",
  y: "\u0443\u03C5",
  z: "\u03B6"
})) {
  for (const variant of variants) lookalikes.set(variant, latin);
}
function fold(text2) {
  return text2.normalize("NFKC").toLowerCase().normalize("NFD").replace(/(?![\u3099\u309a])[\p{M}\p{Cf}]/gu, "").normalize("NFC").replace(/[\p{Script=Cyrillic}\p{Script=Greek}]/gu, (ch) => lookalikes.get(ch) ?? ch);
}
var cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
var cjkRun = new RegExp(cjk.source + "+", "gu");
function forms(text2) {
  const words = text2.replace(cjkRun, " $& ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return { literal: text2.trim(), words: " " + words + " ", compact: words.replaceAll(" ", "") };
}
function matchingTerm(value, terms, projects = false) {
  return terms.find((term) => {
    const needle = forms(fold(term));
    if (!needle.compact) return !!needle.literal && value.literal.includes(needle.literal);
    const found = [...needle.compact].length < 5 && !cjk.test(needle.compact) ? value.words.includes(needle.words) || projects && value.words.includes(" " + needle.compact + " ") : value.compact.includes(needle.compact);
    if (found || !projects) return found;
    return projectTokens(term).some((token2) => [...token2].length >= 4 && !commonWord(token2) && value.words.includes(forms(fold(token2)).words));
  });
}
function mentions(text2, terms) {
  return !!matchingTerm(forms(fold(text2)), terms, true);
}
function matchingWord(text2, terms) {
  const words = forms(fold(text2)).words;
  return terms.find((term) => words.includes(" " + term + " "));
}
var url = /\bwww\.|[\p{L}\d-]+\.(?:com|net|org|io|dev|ai|co|app|me|de|uk|fr|eu|us|ca|au|info|biz|xyz|gg|sh)\b|\w+:\/\//iu;
var sensitive = /diagnos|therapy|lawsuit|divorce|salary|debt|pregnan|medicat|client|employer/i;
var key = /(?:\bsk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|bearer\s+)[\w-]{6,}/i;
var token = /[\w-]{32,}|[a-f\d]{24,}|(?:api[_ -]?key|token|password|secret)\s*[:=]|-----BEGIN .*PRIVATE KEY/i;
function entityForms(text2) {
  const variants = [text2];
  for (let i = 0; i < 3 && text2.includes("&"); i++) {
    const decoded = decodeHTMLStrict(text2);
    if (decoded === text2) break;
    variants.push(decoded);
    text2 = decoded;
  }
  return variants;
}
function guardPublic(text2, ctx, onMatch) {
  if (ctx.projectLabels.some((label) => label.includes("&")) || ctx.extraTerms.some((term) => term.includes("&")))
    ctx = { ...ctx, projectLabels: ctx.projectLabels.flatMap(entityForms), extraTerms: ctx.extraTerms.flatMap(entityForms) };
  for (const variant of entityForms(text2)) {
    const result = check(variant, ctx, onMatch);
    if (!result.ok) return result;
  }
  return { ok: true };
}
var currency = new RegExp("[$\u20AC]|(?<!\\p{L})(?:u\\.?s\\.?d|e\\.?u\\.?r|dollars?|euros?)(?!\\p{L})", "u");
var pricePattern = new RegExp(String.raw`(?:${currency.source})[^\p{L}\p{N}$€]*\p{Nd}|\p{Nd}[^\p{L}\p{N}$€]*(?:${currency.source})`, "u");
var anyCurrency = /[$€£¥]|usd|eur|dollar|euro/i;
function check(text2, ctx, onMatch) {
  const value = fold(text2);
  const normalized = forms(value);
  function reject(reason, term) {
    onMatch?.(term);
    return { ok: false, reason };
  }
  const project = matchingTerm(normalized, ctx.projectLabels, true);
  if (project) return reject("project", project);
  const topic = matchingTerm(normalized, ctx.extraTerms) ?? matchingWord(value, sensitiveWords) ?? value.match(sensitive)?.[0];
  if (topic) return reject("topic", topic);
  if (ctx.noCost && (pricePattern.test(value) || anyCurrency.test(value.replace(/[^\p{L}$€£¥]/gu, "")))) return reject("price", "[redacted]");
  if (value.includes("@")) return reject("email", "@");
  if (key.test(value) || token.test(value)) return reject("key", "[redacted]");
  const link = value.match(url);
  if (link) return reject("url", link[0]);
  const slash = value.match(/[\\/]/);
  if (slash) return reject("path", slash[0]);
  const tool = value.match(/mcp(?:__|\s*:)/i);
  if (tool) return reject("tool", tool[0]);
  return { ok: true };
}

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
function countPhrases(text2) {
  const prose = text2.split("```").filter((_, i) => i % 2 === 0).join(" ");
  const hits = {};
  for (const key2 of phraseKeys) {
    const count4 = prose.match(patterns[key2])?.length;
    if (count4) hits[key2] = count4;
  }
  return hits;
}

// src/core/stat-values.ts
var basic = {
  prompts: (s) => s.prompts,
  sessions: (s) => s.sessions,
  activeDays: (s) => s.activeDays,
  "longestStreak.days": (s) => s.longestStreak.days,
  "biggestDay.prompts": (s) => s.biggestDay.prompts,
  commits: (s) => s.commits.count,
  "tokens.total": (s) => s.tokens.total,
  "longestSession.minutes": (s) => s.longestSession.minutes
};
for (const key2 of phraseKeys) basic[key2] = (s) => s.phrases[key2];
var transcriptStats = {
  interrupts: (s) => s.interrupts,
  toolCalls: (s) => s.toolCalls,
  activeHours: (s) => s.activeHours
};
var aliases = /* @__PURE__ */ new Map([
  ["longestStreak", "longestStreak.days"],
  ["biggestDay", "biggestDay.prompts"],
  ["commits.count", "commits"],
  ["tools", "toolCalls"]
]);
for (const key2 of phraseKeys) aliases.set("phrases." + key2, key2);
var canonicalStatKeys = Object.keys({ ...basic, ...transcriptStats });
var statKeys = [...canonicalStatKeys, ...aliases.keys()];
var canonicalStat = (key2) => aliases.get(key2) ?? key2;
var growthDays = 90;
function transcriptCoverage(coverage2) {
  const ranges = [coverage2["claude-code"], coverage2.codex].filter((c) => c?.transcriptFrom);
  const since = ranges.map((c) => c.transcriptFrom).sort().at(-1) ?? "";
  const until = ranges.map((c) => c.transcriptTo ?? c.to).sort()[0] ?? "";
  const days = (Date.parse(until) - Date.parse(since)) / 864e5 + 1;
  return { since, until, available: days >= 30, comparable: days >= 2 * growthDays };
}
function statValues(s, coverage2 = s.coverage) {
  const transcripts3 = transcriptCoverage(coverage2).available;
  const values = new Map(Object.entries(transcripts3 ? { ...basic, ...transcriptStats } : basic).map(([key2, read]) => [key2, read(s)]));
  for (const [alias, key2] of aliases) {
    const value = values.get(key2);
    if (value !== void 0) values.set(alias, value);
  }
  return values;
}

// src/core/enrichment.ts
var enrichmentLimit = 256 * 1024;
var emojiPattern = new RegExp("^\\p{RGI_Emoji}$", "v");
function record(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function candidate(raw, start) {
  let depth = 0, quoted = false;
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted && ch === "\\") i++;
    else if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "{" || ch === "[")) {
      if (++depth > 16) throw new Error("Enrichment exceeds maximum depth of 16");
    } else if (!quoted && (ch === "}" || ch === "]") && --depth === 0) {
      try {
        const data = JSON.parse(raw.slice(start, i + 1));
        if (record(data) && Object.hasOwn(data, "schemaVersion")) return data;
      } catch {
      }
      return;
    }
  }
}
function firstObject(raw) {
  if (raw.length > enrichmentLimit || new TextEncoder().encode(raw).length > enrichmentLimit)
    throw new Error("Enrichment exceeds 256 KB");
  const fence = /```json\s*([\s\S]*?)```/i.exec(raw);
  for (const body of fence ? [fence[1], raw] : [raw]) {
    for (const match of body.matchAll(/\{(?=\s*")/g)) {
      const data = candidate(body, match.index);
      if (data) return data;
    }
  }
  throw new Error("Expected an enrichment JSON object with schemaVersion");
}
function cleanText(input) {
  const controls = new RegExp("(?<=\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]*)(\\u200d)(?=\\p{Extended_Pictographic})|[\\p{Cc}\\p{Cf}]", "gu");
  return input.replace(/\s/gu, " ").replace(controls, "$1").replace(/ +/g, " ").trim();
}
function shorten(label, max) {
  const prefix = [...label].slice(0, max).join("");
  const end = prefix.lastIndexOf(" ");
  return (end > 0 ? prefix.slice(0, end) : [...prefix].slice(0, max - 1).join("")) + "\u2026";
}
function date2(value, year) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && (year === void 0 || value.startsWith(year + "-")) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}
function parseEnrichment(raw, year, paths) {
  const data = firstObject(raw);
  if (data.schemaVersion !== 1) throw new Error("Expected enrichment schemaVersion 1");
  const value = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] };
  const dropped = [];
  function drop(path, reason) {
    dropped.push({ path, reason });
    return void 0;
  }
  function text2(input, path, max, min = 1, truncate = false) {
    if (typeof input !== "string") return drop(path, "expected text");
    const clean = cleanText(input);
    const length = [...clean].length;
    if (length > max && truncate) {
      drop(path, "truncated");
      return shorten(clean, max);
    }
    if (length < min || length > max) return drop(path, `expected ${min}\u2013${max} characters`);
    return clean;
  }
  function line(input, path, max, stat4, truncate = false) {
    const clean = text2(input, path, max, 1, truncate);
    if (!clean) return;
    const keys2 = [...clean.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    if (keys2.some((key2) => !statKeys.includes(key2))) return drop(path, "unknown stat key");
    if (stat4 && (!keys2.length || keys2.some((key2) => key2 !== stat4))) return drop(path, "expected placeholder for declared stat");
    const rest = clean.replace(/\{[^{}]+\}/g, "");
    if (/[{}]/.test(rest)) return drop(path, "invalid placeholder");
    if (new RegExp("\\p{N}", "u").test(rest)) return drop(path, "digits outside placeholders");
    return clean;
  }
  function tier2(input, path, max = 140, stat4) {
    if (!record(input)) return drop(path, "expected public and reveal lines");
    const broad = line(input.public, path + ".public", max, stat4);
    const reveal = line(input.reveal, path + ".reveal", max, stat4, max === 48);
    if (broad && reveal) return { public: broad, reveal };
  }
  function add(list2, item, path) {
    paths?.set(item, path);
    list2.push(item);
  }
  const totals = { topics: 0, eras: 0, rapidFire: 0 };
  function items(key2, cap, visit) {
    const list2 = data[key2];
    if (!Array.isArray(list2)) return drop(key2, "expected array");
    totals[key2] = list2.length;
    if (list2.length > cap) drop(key2, "ignored entries after " + cap);
    list2.slice(0, cap).forEach((item, i) => {
      const path = key2 + "[" + i + "]";
      if (record(item)) visit(item, path);
      else drop(path, "expected object");
    });
  }
  items("topics", 32, (item, path) => {
    const category = text2(item.category, path + ".category", 48);
    if (category && new RegExp("[{}]|(?<!\\p{L})\\p{N}(?!\\p{L})|\\p{N}[^\\p{L}]*\\p{N}", "u").test(category.normalize("NFKC")))
      return drop(path + ".category", "invalid category");
    const label = text2(item.label, path + ".label", 48, 1, true);
    const keywords = item.match;
    if (!Array.isArray(keywords)) return drop(path + ".match", "expected keyword array");
    if (keywords.length > 12) drop(path + ".match", "ignored entries after 12");
    const match = /* @__PURE__ */ new Set();
    keywords.slice(0, 12).forEach((entry, i) => {
      const word = text2(entry, path + ".match[" + i + "]", 48, 3);
      if (word) match.add(word);
    });
    if (!match.size) return drop(path + ".match", "no valid keywords");
    if (item.count !== void 0) drop(path + ".count", "counted locally");
    if (category && label) add(value.topics, { category, label, match: [...match] }, path);
  });
  items("eras", 4, ({ from, to, label }, path) => {
    if (!date2(from, year) || !date2(to, year) || from.slice(0, 4) !== to.slice(0, 4) || from > to)
      return drop(path, "expected an ISO date range within the year");
    if (value.eras.some((era) => from <= era.to && to >= era.from)) return drop(path, "overlapping era");
    const names = tier2(label, path + ".label", 48);
    if (names) add(value.eras, { from, to, label: names }, path);
  });
  value.eras.sort((a, b) => a.from.localeCompare(b.from));
  items("rapidFire", 6, ({ stat: stat4, line: line2 }, path) => {
    if (typeof stat4 !== "string" || !statKeys.includes(stat4)) return drop(path + ".stat", "unknown stat key");
    const lines2 = tier2(line2, path + ".line", 140, stat4);
    if (lines2) add(value.rapidFire, { stat: stat4, line: lines2 }, path);
  });
  const title = data.title;
  if (record(title)) {
    const name3 = line(title.text, "title.text", 40);
    const why = tier2(title.why, "title.why");
    if (name3 && why) {
      value.title = { text: name3, why };
      if (title.emoji !== void 0) {
        if (typeof title.emoji === "string" && emojiPattern.test(title.emoji)) value.title.emoji = title.emoji;
        else drop("title.emoji", "expected a single emoji");
      }
    }
  } else if (title !== void 0) drop("title", "expected object");
  for (const key2 of ["growth", "bigOne"]) {
    if (data[key2] === void 0) continue;
    const lines2 = tier2(data[key2], key2);
    if (lines2) value[key2] = lines2;
  }
  return { value, dropped, totals };
}
function applyEnrichment(stats2, e, guard, dropped = [], paths, onMatch) {
  const values = statValues(stats2);
  const context = guardContext(stats2, e, guard.extraTerms);
  context.projectLabels.push(...guard.projectLabels);
  function available(input, path) {
    if ([...input.matchAll(/\{([^{}]+)\}/g)].some((m) => !values.get(m[1]))) {
      dropped.push({ path, reason: "stat not available" });
      return false;
    }
    return true;
  }
  function safe(input, path, fallback) {
    if (!available(input, path)) return fallback;
    const report = (term) => onMatch?.(path, term);
    let result2 = guardPublic(input, context, report);
    if (result2.ok && input.includes("{")) result2 = guardPublic(interpolate(input, values), context, report);
    if (result2.ok) return input;
    dropped.push({ path, reason: result2.reason });
    return fallback;
  }
  function tier2(input, path, fallback) {
    return {
      public: safe(input.public, path + ".public", fallback),
      reveal: available(input.reveal, path + ".reveal") ? input.reveal : ""
    };
  }
  const topics = e.topics.map((topic, i) => {
    const path = (paths?.get(topic) ?? `topics[${i}]`) + ".category";
    const word = matchingWord(topic.category, sensitiveWords);
    if (word) {
      onMatch?.(path, word);
      dropped.push({ path, reason: "sensitive category" });
      return { ...topic, category: "Personal" };
    }
    return { ...topic, category: safe(topic.category, path, copy.category) };
  });
  const year = stats2.biggestDay.date.slice(0, 4);
  const eras = [];
  e.eras.forEach((era, i) => {
    const path = paths?.get(era) ?? `eras[${i}]`;
    if (year && !era.from.startsWith(year + "-")) {
      dropped.push({ path, reason: "outside the stats year" });
      return;
    }
    eras.push({ ...era, label: tier2(era.label, path + ".label", copy.era(eras.length)) });
  });
  if (eras.length) {
    eras[0].from = eras[0].from.slice(0, 4) + "-01-01";
    const last = eras[eras.length - 1];
    last.to = last.to.slice(0, 4) + "-12-31";
    for (let i = 1; i < eras.length; i++) {
      const previous = eras[i - 1];
      const until = Date.parse(eras[i].from) - 864e5;
      if (until - Date.parse(previous.to) <= 7 * 864e5)
        previous.to = new Date(until).toISOString().slice(0, 10);
    }
  }
  const rapidFire = [];
  const seen = /* @__PURE__ */ new Set();
  e.rapidFire.forEach((fact, i) => {
    const path = paths?.get(fact) ?? `rapidFire[${i}]`;
    const key2 = canonicalStat(fact.stat);
    if (!values.get(key2) || seen.has(key2)) {
      dropped.push({ path: path + ".stat", reason: seen.has(key2) ? "duplicate stat" : "stat not available" });
      onMatch?.(path + ".stat", fact.stat);
      return;
    }
    seen.add(key2);
    rapidFire.push({ stat: fact.stat, line: tier2(fact.line, path + ".line", "") });
  });
  const result = { schemaVersion: 1, topics, eras, rapidFire };
  if (e.title) {
    result.title = {
      text: safe(e.title.text, "title.text", fallbackTitle(stats2)),
      why: tier2(e.title.why, "title.why", "")
    };
    if (e.title.emoji) result.title.emoji = safe(e.title.emoji, "title.emoji", copy.emoji);
  }
  if (e.growth) result.growth = tier2(e.growth, "growth", "");
  if (e.bigOne) result.bigOne = tier2(e.bigOne, "bigOne", "");
  return result;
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
    const { year, month, day, hour: hour2, minute } = Object.fromEntries(
      format.formatToParts(ts).map((part) => [part.type, part.value])
    );
    return { date: `${year}-${month}-${day}`, hour: Number(hour2), minute: Number(minute) };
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
    const text2 = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (!text2.trim()) continue;
    let record4;
    try {
      record4 = JSON.parse(text2);
    } catch {
      onBad(lineNo);
      continue;
    }
    yield record4;
  }
}

// src/core/sources/claude-code.ts
var source = "claude-code";
var isRow = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var count = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0;
var name = (v) => typeof v === "string" && v.length ? v : void 0;
function unreadable(error, warn) {
  if (!isRow(error) || error.code !== "ELOOP" && error.code !== "EACCES") throw error;
  warn("Skipped unreadable Claude Code source");
}
async function* transcripts(dir, warn) {
  const entries = await readdir(dir, { withFileTypes: true }).catch((error) => {
    unreadable(error, warn);
    return [];
  });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* transcripts(path, warn);
    else if (entry.name.endsWith(".jsonl") && (entry.isFile() || await isSource(path, warn))) yield path;
  }
}
async function isSource(path, warn, directory = false) {
  try {
    const info = await stat(path);
    return directory ? info.isDirectory() : info.isFile();
  } catch (error) {
    if (isRow(error) && error.code === "ENOENT") return false;
    unreadable(error, warn);
    return false;
  }
}
async function* records(dir, warn) {
  async function* rows(path, kind) {
    try {
      yield* readJsonl(path, (n) => warn("Invalid Claude Code " + kind + " line " + n));
    } catch (error) {
      unreadable(error, warn);
    }
  }
  const projects = join(dir, "projects");
  const history = join(dir, "history.jsonl");
  if (await isSource(projects, warn, true)) {
    for await (const path of transcripts(projects, warn)) {
      for await (const row of rows(path, "transcript")) {
        if (isRow(row) && (row.type === "user" || row.type === "assistant"))
          yield { row, history: false, cwd: name(row.cwd) };
      }
    }
  }
  if (await isSource(history, warn)) {
    for await (const row of rows(history, "history")) {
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
function* assistantEvents(base, message, messages, pending, tools) {
  const messageKey = name(message.id);
  if (messageKey && !messages.has(messageKey)) {
    const usage3 = message.usage;
    const first = pending.get(messageKey);
    const model = name(message.model) ?? first?.model;
    if (isRow(usage3) && [
      usage3.input_tokens,
      usage3.output_tokens,
      usage3.cache_creation_input_tokens,
      usage3.cache_read_input_tokens
    ].some((n) => count(n))) {
      messages.add(messageKey);
      pending.delete(messageKey);
      const tokens2 = {
        input: count(usage3.input_tokens),
        output: count(usage3.output_tokens),
        cacheWrite: count(usage3.cache_creation_input_tokens),
        cacheRead: count(usage3.cache_read_input_tokens)
      };
      const hour2 = isRow(usage3.cache_creation) ? count(usage3.cache_creation.ephemeral_1h_input_tokens) : 0;
      if (hour2) tokens2.cacheWrite1h = Math.min(hour2, tokens2.cacheWrite);
      if (model?.toLowerCase() === "claude-haiku-5-5" && tokens2.input + tokens2.cacheRead + tokens2.cacheWrite > 1e5)
        tokens2.longContext = { ...tokens2 };
      yield { ...first ?? base, kind: "assistant", messageKey, model, tokens: tokens2 };
    } else if (!first) {
      pending.set(messageKey, { ...base, kind: "assistant", messageKey, model });
    }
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
  if (!await isSource(path, opts.onWarn)) return;
  let cache;
  try {
    cache = JSON.parse(await readFile(path, "utf8"));
  } catch {
    opts.onWarn("Cannot read Claude Code stats-cache.json");
    return;
  }
  if (!isRow(cache)) return;
  const usage3 = isRow(cache.modelUsage) ? cache.modelUsage : {};
  const available = new Set(calendar(opts.year).filter((date4) => !transcriptDates.has(date4)));
  function* days(rows) {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!isRow(row) || typeof row.date !== "string" || !available.has(row.date)) continue;
      const ts = Date.parse(row.date + "T12:00:00");
      const base = { source, ts, sessionKey: "cache:" + row.date };
      yield { row, base, date: row.date };
    }
  }
  for (const { row, base, date: date4 } of days(cache.dailyModelTokens)) {
    if (!isRow(row.tokensByModel)) continue;
    for (const [model, amount] of Object.entries(row.tokensByModel)) {
      if (model === "<synthetic>") continue;
      const total = count(amount);
      if (!total) continue;
      covered.add(date4);
      yield { ...base, dailyTotal: true, kind: "assistant", model, tokens: splitTokens(total, usage3[model]) };
    }
  }
  for (const { row, base, date: date4 } of days(cache.dailyActivity)) {
    const calls = count(row.toolCallCount);
    if (calls || count(row.sessionCount)) covered.add(date4);
    for (let i = 0; i < calls; i++) yield { ...base, dailyTotal: true, kind: "tool", tool: "other" };
  }
}
async function* claudeCodeEvents(claudeDir, opts) {
  const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const home = basename(claudeDir) === ".claude" ? dirname(claudeDir) : homedir();
  const promptedSessions = /* @__PURE__ */ new Set();
  const messages = /* @__PURE__ */ new Set();
  const pending = /* @__PURE__ */ new Map();
  const tools = /* @__PURE__ */ new Set();
  const covered = /* @__PURE__ */ new Set();
  const transcriptDates = /* @__PURE__ */ new Set();
  function observe(ts, history = false) {
    const { date: date4 } = clock(ts);
    covered.add(date4);
    if (!history) transcriptDates.add(date4);
  }
  let sourceOrder = 0;
  for await (const { row, history, cwd } of records(claudeDir, opts.onWarn)) {
    const id = name(row.sessionId);
    if (!id || history && promptedSessions.has(id)) continue;
    if (typeof row.timestamp !== "string" && typeof row.timestamp !== "number") continue;
    const ts = typeof row.timestamp === "string" ? Date.parse(row.timestamp) : row.timestamp;
    if (new Date(ts).getFullYear() !== opts.year) continue;
    const base = {
      source,
      ts,
      sourceOrder: sourceOrder++,
      sessionKey: createHash("sha256").update(source + ":" + id).digest("hex").slice(0, 16),
      project: cwd ? projectLabel(cwd, home, opts.labels) : void 0
    };
    const message = !history && isRow(row.message) ? row.message : void 0;
    if (!history && row.type === "assistant") {
      if (!message || message.model === "<synthetic>") continue;
      for (const event of assistantEvents(base, message, messages, pending, tools)) {
        observe(event.ts);
        if (event.ts !== ts) observe(ts);
        yield event;
      }
    } else {
      if (!history) {
        if (row.isMeta === true || row.isSidechain === true || row.isCompactSummary === true) continue;
        const origin = isRow(row.origin) ? row.origin.kind : void 0;
        if (origin !== void 0 && origin !== "human") continue;
      }
      const text2 = userText(history ? row.display : message?.content);
      const start = text2.trimStart();
      if (!start || /^<(command-name|local-command-stdout|task-notification|command-message)>/.test(start)) continue;
      if (start.startsWith("[Request interrupted by user")) {
        if (history) continue;
        yield { ...base, kind: "interrupt" };
      } else {
        if (!history) promptedSessions.add(id);
        yield { ...base, kind: "prompt", ...history && { historyOnly: true }, phraseHits: countPhrases(text2), ...opts.includeText ? { text: text2 } : {} };
      }
      observe(ts, history);
    }
  }
  for (const event of pending.values()) {
    observe(event.ts);
    yield event;
  }
  yield* cacheEvents(claudeDir, opts, transcriptDates, covered);
  if (covered.size) {
    const sorted = [...covered].sort();
    const transcriptFrom = sorted.find((date4) => transcriptDates.has(date4));
    const to = sorted[sorted.length - 1];
    const transcriptTo = [...transcriptDates].sort().at(-1);
    opts.onCoverage({
      from: sorted[0],
      to,
      ...transcriptFrom && { transcriptFrom },
      ...transcriptTo && transcriptTo < to && { transcriptTo }
    });
  }
}

// src/core/sources/codex.ts
import { createHash as createHash2 } from "node:crypto";
import { open, readdir as readdir2 } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { basename as basename2, dirname as dirname2, join as join2 } from "node:path";
var source2 = "codex";
var interactiveClients = /* @__PURE__ */ new Set(["codex-tui", "codex_cli_rs", "codex_vscode"]);
var isRow2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var name2 = (v) => typeof v === "string" && v.length ? v : void 0;
var count2 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : void 0;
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
async function mayReachYear(path, year) {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    const bytes2 = Buffer.alloc(Math.min(size, 8192));
    const { bytesRead } = await file.read(bytes2, 0, bytes2.length, size - bytes2.length);
    const line = bytes2.toString("utf8", 0, bytesRead).trimEnd().split("\n").at(-1);
    if (!line || bytesRead !== bytes2.length) return true;
    try {
      const row = JSON.parse(line);
      if (isRow2(row) && typeof row.timestamp === "string")
        return !(new Date(row.timestamp).getFullYear() < year);
    } catch {
    }
    return true;
  } finally {
    await file.close();
  }
}
async function* rollouts(dir, year) {
  const sessions = join2(dir, "sessions");
  const years = await readdir2(sessions).catch((error) => {
    if (isRow2(error) && error.code === "ENOENT") return [];
    throw error;
  });
  for (const folder of years.sort()) {
    if (!/^\d{4}$/.test(folder) || Number(folder) > year) continue;
    for await (const path of transcripts2(join2(sessions, folder)))
      if (Number(folder) === year || await mayReachYear(path, year)) yield path;
  }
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
function usageDelta(info, key2, totals) {
  if (!isRow2(info) || !isRow2(info.total_token_usage)) return;
  const usage3 = info.total_token_usage;
  const prev = totals.get(key2);
  const input = count2(usage3.input_tokens);
  const cached = count2(usage3.cached_input_tokens);
  const output = count2(usage3.output_tokens);
  if (input === void 0 && cached === void 0 && output === void 0) return;
  const gross = input ?? prev?.gross ?? 0;
  const total = { gross, output: output ?? prev?.output ?? 0 };
  const increase = gross - (prev?.gross ?? 0);
  const produced = total.output - (prev?.output ?? 0);
  if (input === void 0) {
    total.pendingCache = cached ?? prev?.pendingCache;
    total.cached = prev?.cached;
    total.cacheLimit = Math.min(prev?.cacheLimit ?? gross, cached ?? gross);
  } else {
    const split = cached ?? (increase < 0 ? void 0 : prev?.pendingCache ?? prev?.cached);
    if (split !== void 0) total.cached = Math.min(gross, split);
  }
  totals.set(key2, total);
  if (increase < 0 || produced < 0 || !increase && !produced) return;
  const priorCacheLimit = prev?.cached ?? prev?.cacheLimit ?? prev?.gross ?? 0;
  const cacheRead = Math.min(increase, Math.max(0, (total.cached ?? 0) - priorCacheLimit));
  return { input: increase - cacheRead, cacheRead, output: produced, cacheWrite: 0 };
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
    const tokens2 = event && payload.type === "token_count" ? usageDelta(payload.info, sessionKey, totals) : void 0;
    if (typeof row.timestamp !== "string") continue;
    const ts = Date.parse(row.timestamp);
    if (new Date(ts).getFullYear() !== opts.year) continue;
    let detail;
    if (tokens2) {
      detail = { kind: "assistant", model, tokens: tokens2 };
    } else if (!event && (payload.type === "function_call" || payload.type === "custom_tool_call")) {
      detail = { kind: "tool", tool: name2(payload.name) ?? "other" };
    } else if (!event && (payload.type === "web_search_call" || payload.type === "tool_search_call")) {
      detail = { kind: "tool", tool: payload.type === "web_search_call" ? "web_search" : "tool_search" };
    } else if (event && payload.type === "turn_aborted") {
      detail = { kind: "interrupt" };
    } else {
      if (!event || !interactive || !userTurn || spawned || reviewing) continue;
      const text2 = userText2(payload);
      if (!text2?.trim() || injected.test(text2.trimStart())) continue;
      detail = { kind: "prompt", phraseHits: countPhrases(text2), ...opts.includeText ? { text: text2 } : {} };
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

// src/core/topics.ts
function matcher(keywords) {
  const literals = keywords.map((word2) => word2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-\s]+/g, "[-\\s]+"));
  const word = String.raw`[\p{L}\p{M}\p{N}_]`;
  return new RegExp(`(?<!${word})(?:${literals.join("|")})(?:es|s)?(?!${word})`, "iu");
}
async function countTopics(e, events) {
  const topics = e.topics.map((topic) => ({ ...topic, count: 0 }));
  if (!topics.length) return { ...e, topics };
  const categories2 = /* @__PURE__ */ new Map();
  const counters = topics.map((topic) => ({ topic, pattern: matcher(topic.match), seen: /* @__PURE__ */ new Set() }));
  for await (const event of events) {
    if (event.kind !== "prompt") continue;
    for (const { topic, pattern, seen } of counters) {
      if (seen.has(event.sessionKey)) continue;
      if (!pattern.test(event.text ?? "")) continue;
      seen.add(event.sessionKey);
      topic.count++;
      const keys2 = categories2.get(topic.category) ?? /* @__PURE__ */ new Set();
      keys2.add(event.sessionKey);
      categories2.set(topic.category, keys2);
    }
  }
  const categoryCounts = Object.fromEntries([...categories2].map(([category, keys2]) => [category, keys2.size]));
  return { ...e, topics, categoryCounts };
}

// src/cli/build.ts
import { chmod, mkdir as mkdir3, readFile as readFile4, realpath as realpath3, stat as stat3 } from "node:fs/promises";
import { basename as basename5, dirname as dirname6, join as join6 } from "node:path";

// src/core/viewmodel.ts
function toolBars(s) {
  const categories2 = ["edit", "read", "search", "shell", "web", "agent", "other"];
  const mcp = s.mcpToolCalls ?? 0;
  const bars = categories2.map((label) => ({
    label: String(label),
    count: s.toolCategories[label] - (label === "other" ? mcp : 0)
  }));
  if (mcp) bars.push({ label: copy.mcp, count: mcp });
  return bars.filter((bar) => bar.count > 0).sort((a, b) => b.count - a.count);
}
function crewModels(s, reveal, visible) {
  const rows = /* @__PURE__ */ new Map();
  for (const model of s.models) {
    if (reveal && !visible(model.name)) continue;
    const name3 = reveal ? model.name : copy.model(model.family);
    const row = rows.get(name3) ?? { name: name3, messages: 0, tokens: 0 };
    const { input, output, cacheRead, cacheWrite } = model.tokens;
    row.messages += model.messages;
    row.tokens += input + output + cacheRead + cacheWrite;
    rows.set(name3, row);
  }
  return [...rows.values()];
}
function ranked(rows, limit = 5) {
  return rows.sort((a, b) => b.value - a.value).slice(0, limit);
}
function times(year, stats2) {
  const weekdays = Array(7).fill(0);
  const first = new Date(Date.UTC(year, 0)).getUTCDay();
  stats2.daily.forEach((value, i) => {
    weekdays[(first + i) % 7] += value;
  });
  function group(label, values, name3) {
    return { label, rows: ranked(values.flatMap((value, i) => value ? [{ label: name3(i), value }] : []), 3) };
  }
  return [
    group("Months", stats2.months, (i) => copy.months[i]),
    group("Weekdays", weekdays, (i) => copy.weekdays[i]),
    group("Hours", stats2.hours, copy.hour)
  ];
}
function buildViewModel(y, o, hosting) {
  const { meta, stats: s, enrichment: e } = y;
  const reveal = o.mode === "reveal";
  const hidden = [...o.hiddenProjects, ...o.hiddenTopics];
  if (reveal) {
    for (const t of e?.topics ?? []) {
      if (mentions(t.label, o.hiddenTopics)) hidden.push(...t.match);
    }
  }
  const ctx = guardContext(s, e, hidden);
  if (hosting) {
    ctx.extraTerms.push(...hosting.privateTerms);
    ctx.noCost = hosting.noCost;
  }
  const visible = (text2) => !mentions(text2, hidden);
  const safe = (text2) => reveal ? visible(text2) : guardPublic(text2, ctx).ok;
  const coverage2 = { ...s.coverage, ...meta.coverage };
  const transcript = transcriptCoverage(coverage2);
  const note = transcript.since > meta.year + "-01-31" && transcript.until >= transcript.since ? copy.coverage(transcript.since, transcript.until, coverage2["claude-code"]?.transcriptFrom === transcript.since) : void 0;
  const full = transcript.available;
  const values = statValues(s, coverage2);
  const scenes = [];
  function untrusted(guarded, slot, text2, fallback) {
    if (text2.trim() && safe(text2)) {
      hosting?.onWording?.();
      return text2;
    }
    guarded.push(slot);
    return fallback;
  }
  function tierLine(guarded, slot, tier2, fallback, stat4) {
    const line = tier2?.[o.mode];
    return line ? untrusted(guarded, slot, interpolate(line, values, stat4), fallback) : fallback;
  }
  function add(id, texts, data, usesTranscript = false, guarded) {
    const vm = { id, mode: o.mode, texts: { heading: copy[id], ...texts }, data };
    if (usesTranscript && note) vm.coverageNote = note;
    if (id === "topTopics" && meta.machines > 1 && e?.topics.some((t) => t.count))
      vm.coverageNote = copy.localTopics;
    if (!hosting && guarded?.length) vm.data.guarded = guarded;
    scenes.push(vm);
    return vm;
  }
  const year = copy.year(meta.year);
  const sessions = copy.sessions(s.sessions);
  const days = copy.days(s.activeDays);
  const streak = copy.streak(s.longestStreak.days);
  const hours2 = {};
  if (full && s.activeHours) hours2.hours = copy.hours(s.activeHours);
  const cost = o.showCost && s.cost.usd > 0;
  const price = {};
  if (cost) price.cost = copy.cost(s.cost);
  const title = (guarded) => e?.title ? untrusted(guarded, "title", interpolate(e.title.text, values), fallbackTitle(s)) : fallbackTitle(s);
  const fingerprint = { year: meta.year, daily: s.daily, months: s.months };
  const usageOnly = !s.prompts && !s.sessions;
  const toolLabel = usageOnly && !s.agentRuns ? "Cached tool calls" : "Tool calls";
  const usage3 = s.agentRuns ? number(s.agentRuns) + (s.agentRuns === 1 ? " agent run" : " agent runs") : s.tokens.total ? copy.tokens(s.tokens.total) + " from cached totals" : s.toolCalls ? number(s.toolCalls) + (s.toolCalls === 1 ? " cached tool call" : " cached tool calls") : copy.commits(s.commits.count);
  add("cover", { year, ...usageOnly ? { usage: usage3 } : { sessions } }, hosting ? { daily: s.daily } : { ...fingerprint, sessions: s.sessions });
  if (s.activeDays) {
    const { from, to } = s.longestStreak;
    add("showingUp", { days, streak, ...hours2 }, hosting ? { daily: s.daily } : {
      daily: s.daily,
      activeDays: s.activeDays,
      longestStreak: { from, to, days: s.longestStreak.days },
      ...full && { activeHours: s.activeHours }
    }, full);
  }
  if (s.hours.some(Boolean))
    add("rhythm", { peak: copy.peak(s.peakHours) }, { hours: s.hours, peakHours: s.peakHours });
  const groups = times(meta.year, s);
  if (groups.some((g) => g.rows.length)) add("yourTop", {}, { groups: groups.filter((g) => g.rows.length) });
  if (e?.eras.length) {
    const guarded = [];
    const start = Date.UTC(meta.year, 0);
    const length = (Date.UTC(meta.year + 1, 0) - start) / 864e5;
    const day = (date4) => (Date.parse(date4) - start) / 864e5;
    const eras = e.eras.flatMap(({ from, to, label }, i) => {
      const first = day(from), end = day(to) + 1;
      if (!(first >= 0 && first < end && end <= length)) return [];
      const a = copy.months[new Date(from).getUTCMonth()], b = copy.months[new Date(to).getUTCMonth()];
      const total = s.daily.slice(first, end).reduce((sum, n) => sum + n, 0);
      return [{
        ...!hosting && { from, to },
        start: first / length,
        end: end / length,
        rate: total / (end - first),
        range: a === b ? a : a + "\u2013" + b,
        label: untrusted(guarded, `eras:${i}:label`, interpolate(label[o.mode], values), copy.era(i))
      }];
    });
    if (eras.length) add("eras", {}, { eras, months: s.months }, false, guarded);
  }
  const cli = meta.sources.some((source5) => source5 === "claude-code" || source5 === "codex");
  const projects = s.projects.filter((p) => visible(p.label) && (p.commits > 0 || cli && (p.prompts > 0 || (p.cliSessions ?? p.sessions) > 0)));
  const commits2 = projects.reduce((total, p) => total + (p.commits || 0), 0);
  const busiest = projects.reduce((peak2, p) => Math.max(peak2, p.activeDays), 0);
  const activity2 = reveal ? "Busiest project: " + copy.days(busiest) : days + " across " + copy.projects(projects.length);
  const bars = full ? toolBars(s) : [];
  if (projects.length) {
    add("built", {
      projects: copy.projects(projects.length),
      activity: activity2,
      ...commits2 && { commits: copy.commits(commits2) }
    }, {
      projectCount: projects.length,
      ...!hosting && { commits: commits2, categories: bars },
      ...reveal && { projects: projects.slice(0, 3).map(({ label, sessions: sessions2, prompts, commits: commits3, activeDays, peakHour, added, deleted }) => ({ label, sessions: sessions2, prompts, commits: commits3, activeDays, peakHour, added, deleted })) }
    }, bars.length > 0);
  }
  if (reveal && projects.length) add("topProjects", { projects: copy.projects(projects.length), activity: activity2 }, {
    rows: ranked(projects.map((p) => ({ label: p.label, value: p.activeDays, commits: p.commits }))),
    projectCount: projects.length,
    commits: commits2
  });
  if (e?.topics.length) {
    const guarded = [];
    const specific = e.topics.filter((t) => t.count !== 0 && (!hosting || t.count !== void 0) && (!reveal || visible(t.label))).map((t, i) => ({
      label: reveal ? t.label : untrusted(guarded, `topics:${i}:label`, t.category, copy.category),
      count: t.count
    }));
    const totals = /* @__PURE__ */ new Map();
    for (const { label, count: count4 } of specific) {
      if (count4 === void 0) continue;
      const union2 = !reveal && e?.categoryCounts && Object.hasOwn(e.categoryCounts, label) ? e.categoryCounts[label] : count4;
      totals.set(label, Math.max(totals.get(label) ?? 0, union2));
    }
    const rows = ranked(Array.from(totals, ([label, value]) => ({ label, value })));
    if (rows.length) add("topTopics", {}, { rows }, false, guarded);
  }
  const big = s.biggestDay;
  const longest = s.longestSession;
  if (big.date) {
    const guarded = [];
    const biggest = copy.biggest(big);
    const repeatsBiggest = /\{biggestDay(?:\.prompts)?\}/.test(e?.bigOne?.[o.mode] ?? "");
    const line = e?.bigOne && !(hosting && repeatsBiggest) ? tierLine(guarded, "line", e.bigOne, biggest) : void 0;
    add("bigOne", {
      biggest,
      ...longest.minutes > 0 && { session: copy.session(longest.minutes, reveal && longest.lowerBound) },
      ...line && (!hosting || line !== biggest) && { line }
    }, {
      ...!hosting && { repeatsBiggest },
      ...(!hosting || !longest.minutes) && { daily: s.daily },
      biggestDay: hosting ? { date: big.date } : { date: big.date, prompts: big.prompts, ...full && { activeMinutes: big.activeMinutes } },
      ...longest.minutes > 0 && { longestSession: {
        minutes: longest.minutes,
        prompts: longest.prompts,
        ...!hosting && longest.lowerBound && { lowerBound: true },
        ...longest.start && { start: longest.start },
        ...longest.activity && { activity: longest.activity },
        ...longest.elapsedMinutes !== void 0 && { elapsedMinutes: longest.elapsedMinutes },
        ...reveal && longest.project && visible(longest.project) && { project: longest.project }
      } }
    }, false, guarded);
  }
  const rapidGuarded = [];
  const templates = rapidLines(s, full);
  const facts = e?.rapidFire.slice(0, 6) ?? [];
  const used = /* @__PURE__ */ new Set(["activeDays", "biggestDay", "tokens.total", "longestSession.minutes"]);
  const kickers = [];
  const lines2 = [];
  for (let i = 0; i < Math.max(4, facts.length); i++) {
    const fact = facts[i];
    const stat4 = fact && canonicalStat(fact.stat).replace(/\.(days|prompts)$/, "");
    const eligible = fact && values.get(fact.stat) && !used.has(stat4);
    const line = hosting && !eligible ? "" : tierLine(rapidGuarded, "lines:" + i, fact?.line, "", fact?.stat);
    const selected = line && eligible ? { stat: stat4, line } : templates.find((t) => !used.has(t.stat));
    if (!selected) continue;
    used.add(selected.stat);
    kickers.push(rapidKicker(selected.stat));
    lines2.push(selected.line.replace(/\.{2,}$/, "."));
  }
  if (lines2.length) add("rapidFire", {}, { lines: lines2, kickers }, full, rapidGuarded);
  const models = crewModels(s, reveal, visible);
  const sources = meta.sources.map((source5) => {
    const { sessions: sessions2, share, prompts } = s.bySource[source5];
    return { source: source5, sessions: sessions2, share, prompts };
  });
  if (s.prompts && (sources.length || models.length))
    add("crew", {}, hosting ? {
      sources: sources.map(({ source: source5, share, prompts }) => ({ source: source5, share, prompts })),
      models: models.map(({ name: name3 }) => ({ name: name3 }))
    } : { sources, models });
  const families2 = ranked(crewModels(s, false, visible).flatMap((m) => m.messages ? [{ label: m.name, value: m.messages }] : []));
  if (families2.length) add("topModels", {}, {
    rows: families2,
    shares: sources.filter((s2) => s2.prompts).map((s2) => ({ label: copy.share(s2.source, s2.share), value: s2.share }))
  });
  if (s.tokens.total) {
    const linked = Object.values(s.cost.byProject).reduce((sum, usd) => sum + usd, 0);
    const descending = (a, b) => b.costUsd - a.costUsd;
    const estimated = new Set(s.projects.filter((p) => p.costEstimated).map((p) => p.label));
    const unlinkedUsd = s.cost.usd - linked;
    const tolerance = 1e-9 * Math.max(1, s.cost.usd);
    const fuel = add("fuel", { tokens: copy.tokens(s.tokens.total), ...price }, hosting ? {} : {
      tokens: s.tokens.total,
      ...cost && { costUsd: s.cost.usd, asOf: s.cost.asOf },
      ...cost && reveal && {
        byProject: Object.entries(s.cost.byProject).filter(([label, usd]) => usd > 0 && visible(label)).map(([label, costUsd2]) => ({ label, costUsd: costUsd2, costEstimated: estimated.has(label) })).sort(descending),
        ...unlinkedUsd > tolerance && { unlinkedUsd },
        byModel: Object.entries(s.cost.byModel).filter(([name3]) => visible(name3)).map(([name3, costUsd2]) => ({ name: name3, costUsd: costUsd2 })).sort(descending),
        unpriced: s.cost.unpriced.filter(visible)
      }
    });
    if (cost && reveal) {
      const notes = [];
      if (estimated.size) notes.push(copy.projectEstimate);
      if (unlinkedUsd > s.cost.usd * 0.1 + tolerance) notes.push(copy.projectCoverage);
      if (notes.length) fuel.coverageNote = notes.join("\n");
    }
  }
  const moves2 = ranked(bars.filter((b) => b.label !== "other").map((b) => ({ label: copy.moveLabel(b.label), value: b.count })));
  if (moves2.length) add("topMoves", {}, { rows: moves2 }, true);
  const { sessionMinutes, autonomy, interruptsPerSession } = s.growth;
  const comparison = ({ early, late }) => ({ early, late });
  if (transcript.comparable && [sessionMinutes, autonomy, interruptsPerSession].some((m) => m.early || m.late)) {
    const guarded = [];
    const fallback = copy.growthLine(s);
    const line = tierLine(guarded, "line", e?.growth, fallback);
    const format = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const from = Date.parse(transcript.since), to = Date.parse(transcript.until);
    const offset = (growthDays - 1) * 864e5;
    const span = format.format(from) + "\u2013" + format.format(from + offset) + " vs. " + format.format(to - offset) + "\u2013" + format.format(to);
    add("growth", { line, span }, {
      sessionMinutes: comparison(sessionMinutes),
      autonomy: comparison(autonomy),
      interruptsPerSession: comparison(interruptsPerSession)
    }, true, guarded);
  }
  const badges = s.badges.filter((b) => full || !["longHaul", "toolbox"].includes(b.id)).map(({ id, name: name3, tier: tier2, value }) => hosting ? { id, name: name3 } : { id, name: name3, tier: tier2, value });
  if (badges.length) add("badges", {}, { badges }, badges.some((b) => ["longHaul", "toolbox"].includes(b.id)));
  const titleGuarded = [];
  if (s.hours.some(Boolean)) add("title", {
    title: title(titleGuarded),
    why: tierLine(titleGuarded, "why", e?.title?.why, copy.why(s)),
    ...!hosting && e?.title?.emoji && { emoji: untrusted(titleGuarded, "emoji", e.title.emoji, copy.emoji) }
  }, hosting ? {} : { hours: s.hours, daily: s.daily }, false, titleGuarded);
  const panels = usageOnly ? [
    ...s.agentRuns ? [["Agent runs", number(s.agentRuns)]] : [],
    ...s.toolCalls ? [[toolLabel, number(s.toolCalls)]] : [],
    ...s.commits.count ? [["Commits", number(s.commits.count)]] : []
  ] : [
    ["Active days", number(s.activeDays)],
    ["Longest streak", number(s.longestStreak.days) + (s.longestStreak.days === 1 ? " day" : " days")],
    full && s.activeHours ? ["Active hours", s.activeHours < 0.5 ? "< 1" : "\u2248 " + number(Math.round(s.activeHours))] : ["Sessions", number(s.sessions)],
    families2.length ? ["Top model", families2[0].label] : ["Prompts", number(s.prompts)],
    groups[0].rows.length ? ["Top month", groups[0].rows[0].label] : ["Commits", number(s.commits.count)],
    ...moves2.length ? [["Top move", moves2[0].label]] : [],
    ["Badges", number(badges.length)]
  ];
  if (s.tokens.total) panels.push(["Tokens", number(s.tokens.total)]);
  if (cost) panels.push(["API list prices", "\u2248 " + copy.price(s.cost.usd)]);
  const textures = {
    "Active days": s.daily,
    "Longest streak": [s.longestStreak.days],
    "Active hours": s.hours,
    Sessions: sources.map((source5) => source5.sessions),
    "Top model": families2.map((row) => row.value),
    Prompts: s.daily,
    "Top month": s.months,
    Commits: [s.commits.count],
    "Top move": moves2.map((row) => row.value),
    Badges: [badges.length],
    "Agent runs": [s.agentRuns],
    [toolLabel]: [s.toolCalls],
    Tokens: [s.tokens.input, s.tokens.output, s.tokens.cacheRead, s.tokens.cacheWrite],
    ...cost && { "API list prices": Object.values(s.cost.bySource) }
  };
  if (hosting && cost) {
    textures["API list prices"] = textures["API list prices"].map((value) => typeof value === "number" ? value : 0);
  }
  const summaryGuarded = [];
  add("summary", {
    year,
    title: title(summaryGuarded),
    ...!hosting && { ...usageOnly ? { usage: usage3 } : { days, streak, sessions }, ...hours2 },
    ...price
  }, hosting ? {
    daily: s.daily,
    panels,
    sunHour: s.peakHours[0],
    textures: Object.fromEntries(panels.map(([label]) => [label, textures[label]]))
  } : {
    ...fingerprint,
    panels,
    textures,
    sunHour: s.peakHours[0],
    activeDays: s.activeDays,
    sessions: s.sessions,
    prompts: s.prompts,
    ...cost && { costUsd: s.cost.usd }
  }, full, summaryGuarded);
  return scenes;
}
var hostedOptions = { mode: "public", hiddenProjects: [], hiddenTopics: [], showCost: false };
function hasActivity({ stats: stats2 }) {
  return stats2.sessions || stats2.prompts || stats2.commits.count;
}
function identityParts(identity) {
  const parts = identity.includes("@") ? [identity.split("@")[0]] : identity.normalize("NFC").split(/[^\p{L}\p{M}\p{N}]+/u);
  return parts.filter((part) => [...part].length >= 4 && !commonWord(part));
}
function pricingDates(asOf) {
  if (!asOf) return [];
  const [year, month, day] = asOf.split("-");
  const long = new Date(asOf).toLocaleString("en-US", { month: "long", timeZone: "UTC" });
  const months = [month, String(+month), copy.months[+month - 1], long];
  const n = +day, suffix = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  const days = [day, String(n), n + suffix, day + suffix];
  return [asOf, ...months.flatMap((m) => days.flatMap((d) => [m + d + year, d + m + year, year + m + d]))];
}
function hostingTerms(stats2, identities2, noCost) {
  const { byModel, unpriced, asOf } = stats2.cost;
  return [.../* @__PURE__ */ new Set([
    ...identities2,
    ...identities2.flatMap(identityParts),
    ...stats2.models.map((m) => m.name),
    ...Object.keys(byModel),
    ...unpriced,
    ...noCost ? pricingDates(asOf) : []
  ])];
}
function hasPublicWording(book, noCost = false) {
  if (!book.enrichment || !hasActivity(book)) return false;
  let found = false;
  buildViewModel(book, hostedOptions, {
    noCost,
    privateTerms: hostingTerms(book.stats, [], noCost),
    onWording: () => {
      found = true;
    }
  });
  return found;
}
function publicPayload(book, identities2, noCost = false) {
  const { meta, stats: stats2 } = book;
  const base = { kind: "yearwoven.public", meta: { year: meta.year, overlap: meta.overlap } };
  if (!hasActivity(book)) return { ...base, scenes: [] };
  const { input, output, cacheRead, cacheWrite } = stats2.tokens;
  const { usd, asOf } = stats2.cost;
  const privateTerms = hostingTerms(stats2, identities2, noCost);
  const models = (showCost) => buildViewModel(book, { ...hostedOptions, showCost }, { noCost, privateTerms });
  const cost = !noCost && usd > 0;
  const scenes = models(cost);
  const rankedModels = scenes.some((vm) => vm.id === "topModels");
  return {
    ...base,
    stats: { peakHours: stats2.peakHours, tokens: { input, output, cacheRead, cacheWrite }, ...cost && { cost: { asOf } } },
    scenes: scenes.filter((vm) => vm.id !== "crew" || !rankedModels),
    // Only Fuel and Summary change when Show cost is unchecked.
    ...cost && { withoutCost: models(false).filter((vm) => vm.id === "fuel" || vm.id === "summary") }
  };
}

// src/core/badges.ts
var badgeNames = /* @__PURE__ */ new Map([
  ["streak7", "Seven Day Streak"],
  ["streak30", "Thirty Day Streak"],
  ["centurion", "Centurion"],
  ["fullCalendar", "Full Calendar"],
  ["midnightOil", "Midnight Oil"],
  ["longHaul", "Long Haul"],
  ["modelCollector", "Model Collector"],
  ["toolbox", "Toolbox"],
  ["bilingual", "Bilingual"],
  ["commitMachine", "Commit Machine"],
  ["polite", "Polite"]
]);
function computeBadges(s) {
  const badges = [];
  function award(id, value, threshold) {
    if (value >= threshold) badges.push({ id, name: badgeNames.get(id), value });
  }
  award("streak7", s.longestStreak.days, 7);
  award("streak30", s.longestStreak.days, 30);
  award("centurion", s.activeDays, 100);
  award("fullCalendar", s.months.filter((n) => n > 0).length, 12);
  award("midnightOil", s.midnightDays ?? 0, 20);
  award("longHaul", s.longestSession.minutes, 240);
  award("modelCollector", new Set(s.models.filter((m) => m.name !== "unknown").map((m) => m.family)).size, 4);
  award("toolbox", s.toolCalls, 1e3);
  award("bilingual", [s.bySource["claude-code"], s.bySource.codex].filter((x) => x.sessions > 0).length, 2);
  award("commitMachine", s.commits.count, 1e3);
  if (s.prompts) award("polite", 100 * s.phrases.thanks / s.prompts, 5);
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
      longContextMultiplier: 5,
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
function costUsd(tokens2, p) {
  function base(t) {
    const hour2 = t.cacheWrite1h ?? 0;
    return t.input * p.input + t.output * p.output + t.cacheRead * p.cacheRead + (t.cacheWrite - hour2) * p.cacheWrite + hour2 * 2 * p.input;
  }
  const premium = tokens2.longContext && p.longContextMultiplier ? base(tokens2.longContext) * (p.longContextMultiplier - 1) : 0;
  return (base(tokens2) + premium) / 1e6;
}

// src/core/session.ts
var slotMs = 15 * 6e4;
var maxLaps = 7;
var maxSlots = maxLaps * 96;
function validTrace({ start, activity: activity2, elapsedMinutes }) {
  if (start !== void 0) {
    if (typeof start !== "string" || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(start)) return false;
    const time = Date.parse(start + "Z");
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 16) !== start) return false;
  }
  return (activity2 === void 0 || Array.isArray(activity2) && activity2.length <= maxSlots && activity2.every((n) => Number.isSafeInteger(n) && n >= 0)) && (elapsedMinutes === void 0 || typeof elapsedMinutes === "number" && Number.isFinite(elapsedMinutes) && elapsedMinutes >= 0);
}
var gapMinutes = 6 * 60;
function stretchProject(session) {
  return session.stretchProject === void 0 ? session.project : session.stretchProject ?? void 0;
}
function stretchFromHistory(session) {
  return !!(session.historyOnly || session.stretchHistoryOnly);
}
function transcriptMinutes(session) {
  if (!session.prompts || session.historyOnly) return void 0;
  return session.transcriptMinutes ?? (session.stretchHistoryOnly ? void 0 : session.minutes);
}
function stretchMinutes(session) {
  const span = session.elapsedMinutes ?? (session.start ? session.minutes : (session.last - session.first) / 6e4);
  if (session.stretchPrompts === void 0 && span > gapMinutes && span - session.minutes > gapMinutes) return void 0;
  return span;
}
function longestStretch(times2, prompts) {
  let best = { start: times2[0], elapsed: 0, count: 0 };
  let first = 0, nextPrompt = 0;
  for (let i = 0; i < times2.length; i++) {
    if (i + 1 < times2.length && times2[i + 1] - times2[i] <= gapMinutes * 6e4) continue;
    const start = times2[first], elapsed = times2[i] - start;
    const before = nextPrompt;
    while (nextPrompt < prompts.length && prompts[nextPrompt] <= times2[i]) nextPrompt++;
    const count4 = nextPrompt - before;
    if (elapsed > best.elapsed || elapsed === best.elapsed && count4 > best.count)
      best = { start, elapsed, count: count4 };
    first = i + 1;
  }
  return best;
}

// src/core/stats-builder.ts
var pad = (n) => String(n).padStart(2, "0");
var hours = () => Array(24).fill(0);
var emptyTokens = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
function addCounts(target, delta) {
  target.input += delta.input;
  target.output += delta.output;
  target.cacheWrite += delta.cacheWrite;
  target.cacheRead += delta.cacheRead;
  if (delta.cacheWrite1h) target.cacheWrite1h = (target.cacheWrite1h ?? 0) + delta.cacheWrite1h;
}
function addTokens(target, delta) {
  addCounts(target, delta);
  if (delta.longContext) addCounts(target.longContext ??= emptyTokens(), delta.longContext);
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
    bySource: { "claude-code": 0, codex: 0 }
  };
}
function dailyUsage(day, source5) {
  const sources = day.usageBySource ??= {};
  return sources[source5] ??= {};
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
  promptTimes = /* @__PURE__ */ new Map();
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
  setCoverage(source5, coverage2) {
    this.raw.coverage[source5] = { ...coverage2 };
  }
  warn(msg) {
    this.raw.warnings.push(msg);
  }
  include(list2, key2) {
    let seen = this.members.get(list2);
    if (!seen) this.members.set(list2, seen = /* @__PURE__ */ new Set());
    if (seen.has(key2)) return;
    seen.add(key2);
    list2.push(key2);
  }
  add(e) {
    const { date: date4, hour: hour2 } = this.clock(e.ts);
    const raw = this.raw;
    if (!date4.startsWith(`${raw.year}-`)) return;
    if (e.kind === "commit") {
      if (!e.commit || this.commits.has(e.commit.key)) return;
      this.commits.add(e.commit.key);
      const project2 = raw.projects[e.project ?? "unknown"] ??= newProject();
      project2.commitKeys.push(e.commit.key);
      const { added, deleted } = e.commit;
      const lines2 = project2.commitLines ??= /* @__PURE__ */ Object.create(null);
      lines2[e.commit.key] = { added, deleted };
      project2.added += e.commit.added;
      project2.deleted += e.commit.deleted;
      return;
    }
    if ((e.kind === "assistant" || e.kind === "prompt") && e.messageKey !== void 0) {
      const key2 = e.source + ":" + e.messageKey;
      if (this.messages.has(key2)) return;
      this.messages.add(key2);
    }
    const { sessionKey, ts, source: source5 } = e;
    const day = raw.days[date4] ??= newDay();
    const project = e.project === void 0 ? void 0 : raw.projects[e.project] ??= newProject();
    if (e.kind === "tool") {
      const name3 = e.tool ?? "other";
      raw.tools[name3] = (raw.tools[name3] ?? 0) + 1;
      day.tools++;
      if (project) project.tools++;
    }
    if (e.kind === "assistant") this.recordAssistant(e, day, project);
    if (e.dailyTotal) return;
    const session = raw.sessions[sessionKey] ??= { source: source5, first: ts, last: ts, prompts: 0, tools: 0, minutes: 0 };
    session.first = Math.min(session.first, ts);
    session.last = Math.max(session.last, ts);
    let times2 = this.times.get(sessionKey);
    if (!times2) this.times.set(sessionKey, times2 = []);
    times2.push({ ts, order: e.sourceOrder ?? times2.length, project: e.project });
    this.include(day.sessions, sessionKey);
    if (project) this.include(project.sessions, sessionKey);
    switch (e.kind) {
      case "prompt": {
        day.prompts++;
        day.bySource[source5]++;
        if (hour2 < 5) day.midnightPrompt = true;
        raw.hours[hour2]++;
        session.prompts++;
        let prompts = this.promptTimes.get(sessionKey);
        if (!prompts) this.promptTimes.set(sessionKey, prompts = []);
        prompts.push(ts);
        if (e.historyOnly) session.historyOnly = true;
        if (project && e.project !== void 0) {
          const counts2 = dailyUsage(day, source5).promptsByProject ??= /* @__PURE__ */ Object.create(null);
          counts2[e.project] = (counts2[e.project] ?? 0) + 1;
          this.include(project.days, date4);
          project.prompts++;
          project.hours[hour2]++;
        }
        if (e.phraseHits) {
          for (const key2 of phraseKeys) raw.phrases[key2] += e.phraseHits[key2] ?? 0;
        }
        break;
      }
      case "tool":
        session.tools++;
        break;
      case "interrupt":
        day.interrupts++;
        session.interrupts = (session.interrupts ?? 0) + 1;
        break;
    }
  }
  recordAssistant(e, day, project) {
    const raw = this.raw;
    const { source: source5 } = e;
    if (!e.dailyTotal) day.assistant++;
    if (!e.model && !e.tokens) return;
    const model = e.model ?? "unknown";
    const usage3 = raw.models[model] ??= { ...emptyTokens(), messages: 0 };
    if (!e.dailyTotal) usage3.messages++;
    if (!e.tokens) return;
    addTokens(usage3, e.tokens);
    addTokens(day.tokens, e.tokens);
    const sourceModels = raw.tokensBySource[source5] ??= /* @__PURE__ */ Object.create(null);
    addTokens(sourceModels[model] ??= emptyTokens(), e.tokens);
    const models = project ? project.tokensByModel : dailyUsage(day, source5).unlinkedByModel ??= /* @__PURE__ */ Object.create(null);
    addTokens(models[model] ??= emptyTokens(), e.tokens);
  }
  result() {
    const slots = /* @__PURE__ */ new Map();
    for (const day of Object.values(this.raw.days)) day.minutes = 0;
    for (const [key2, events] of this.times) {
      const session = this.raw.sessions[key2];
      let first;
      for (const event of events)
        if (event.project !== void 0 && (!first || event.order < first.order)) first = event;
      if (first) session.project = first.project;
      const prompts = this.promptTimes.get(key2);
      if (!prompts) continue;
      events.sort((a, b) => a.ts - b.ts || a.order - b.order);
      const times2 = events.map((e) => e.ts);
      prompts.sort((a, b) => a - b);
      const { start, elapsed, count: count4 } = longestStretch(session.historyOnly ? prompts : times2, prompts);
      session.stretchPrompts = count4;
      const project = events.find((e) => e.ts >= start && e.ts <= start + elapsed && e.project !== void 0)?.project;
      if (project !== session.project) session.stretchProject = project ?? null;
      else delete session.stretchProject;
      const { date: date4, hour: hour2, minute } = this.clock(start);
      session.start = date4 + "T" + pad(hour2) + ":" + pad(minute);
      const bins = Math.min(maxSlots, Math.floor(elapsed / slotMs) + 1);
      session.activity = Array(bins).fill(0);
      for (const ts of prompts) {
        if (ts < start || ts > start + elapsed) continue;
        const slot = Math.floor((ts - start) / slotMs);
        if (slot < bins) session.activity[slot]++;
      }
      let active = 0;
      for (let i = 0; i < times2.length; i++) {
        const { date: date5, hour: hour3, minute: minute2 } = this.clock(times2[i]);
        const slot = hour3 * 4 + Math.floor(minute2 / 15);
        slots.set(date5, (slots.get(date5) ?? 0n) | 1n << BigInt(slot));
        if (!i) continue;
        const gap = times2[i] - times2[i - 1];
        if (gap === 0 || gap > 30 * 6e4) continue;
        active += gap;
        this.raw.days[date5].minutes += gap / 6e4;
      }
      session.minutes = active / 6e4;
      if (elapsed !== active) session.elapsedMinutes = elapsed / 6e4;
      else delete session.elapsedMinutes;
    }
    for (const [date4, bits] of slots) this.raw.days[date4].slots = bits.toString(16).padStart(24, "0");
    return this.raw;
  }
};

// src/core/types.ts
var sourceIds = ["claude-code", "codex"];

// src/core/derive.ts
var families = [
  [/^claude-opus/i, "claude-opus"],
  [/^claude-sonnet/i, "claude-sonnet"],
  [/^claude-haiku/i, "claude-haiku"],
  [/^claude-fable/i, "claude-fable"],
  [/^gpt-.*-sol/i, "gpt-sol"],
  [/^gpt-.*-astra/i, "gpt-astra"],
  [/^gpt-/i, "gpt"],
  [/^o\d/i, "o"]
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
    bySource: { "claude-code": 0, codex: 0 }
  };
  const prices = new Map(Object.entries(raw.models).filter(([, t]) => t.input || t.output || t.cacheRead || t.cacheWrite).map(([name3]) => [name3, priceFor(name3, table)]));
  function subtotal(models) {
    let usd = 0;
    for (const [name3, tokens2] of Object.entries(models)) {
      const price = prices.get(name3);
      if (price) usd += costUsd(tokens2, price);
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
  for (const source5 of sourceIds) cost.bySource[source5] = subtotal(raw.tokensBySource?.[source5] ?? {});
  for (const [label, project] of Object.entries(raw.projects))
    cost.byProject[label] = subtotal(project.tokensByModel);
  const estimated = /* @__PURE__ */ new Set();
  function allocate({ promptsByProject, unlinkedByModel }) {
    if (!promptsByProject || !unlinkedByModel) return;
    const usd = subtotal(unlinkedByModel);
    const total = Object.values(promptsByProject).reduce((sum, count4) => sum + count4, 0);
    if (!usd || !total) return;
    for (const [label, count4] of Object.entries(promptsByProject)) {
      if (!count4) continue;
      cost.byProject[label] += usd * count4 / total;
      estimated.add(label);
    }
  }
  for (const day of Object.values(raw.days)) {
    allocate(day);
    for (const usage3 of Object.values(day.usageBySource ?? {})) allocate(usage3);
  }
  return { cost, estimated };
}
function usage(raw) {
  const tokens2 = { ...emptyTokens(), total: 0 };
  const models = Object.entries(raw.models).map(([name3, { messages, input, output, cacheRead, cacheWrite }]) => {
    const counts2 = { input, output, cacheRead, cacheWrite };
    addTokens(tokens2, counts2);
    const family = families.find(([pattern]) => pattern.test(name3))?.[1] ?? "other";
    return { name: name3, family, tokens: counts2, messages };
  });
  tokens2.total = tokens2.input + tokens2.output + tokens2.cacheRead + tokens2.cacheWrite;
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
  for (const [name3, count4] of Object.entries(raw.tools)) {
    if (name3.startsWith("mcp__")) mcpToolCalls += count4;
    toolCategories[categories.get(name3) ?? "other"] += count4;
  }
  return { tokens: tokens2, models, toolCategories, mcpToolCalls };
}
function growth(raw, dates) {
  const { since, until, comparable } = transcriptCoverage(raw.coverage);
  const span = dates.filter((d) => d >= since && d <= until);
  const clock = localClock(raw.timeZone);
  function window(days) {
    let count4 = 0, measured = 0, minutes = 0, prompts = 0, tools = 0, interrupts = 0;
    if (!comparable || span.length < 2 * growthDays) return { count: count4, measured, minutes, prompts, tools, interrupts };
    for (const s of Object.values(raw.sessions)) {
      if (!s.prompts || s.historyOnly || !raw.coverage[s.source]?.transcriptFrom) continue;
      if (clock(s.first).date < days[0] || clock(s.last).date > days[days.length - 1]) continue;
      count4++;
      const active = transcriptMinutes(s);
      if (active !== void 0) {
        measured++;
        minutes += active;
      }
      prompts += s.prompts;
      tools += s.tools;
      interrupts += s.interrupts ?? 0;
    }
    return { count: count4, measured, minutes, prompts, tools, interrupts };
  }
  const early = window(span.slice(0, growthDays));
  const late = window(span.slice(-growthDays));
  function compare2(metric, denominator) {
    if (!early[denominator] || !late[denominator]) return { early: 0, late: 0 };
    return { early: early[metric] / early[denominator], late: late[metric] / late[denominator] };
  }
  return {
    sessionMinutes: compare2("minutes", "measured"),
    autonomy: compare2("tools", "prompts"),
    interruptsPerSession: compare2("interrupts", "count")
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
  const coverage2 = Object.values(raw.coverage);
  const covered = coverage2.length ? dates.filter((date4) => coverage2.some((c) => c.from <= date4 && date4 <= c.to)) : dates.filter((date4) => date4 >= observed[0] && date4 <= observed[observed.length - 1]);
  const daily = dates.map((date4) => raw.days[date4]?.prompts ?? 0);
  const months = Array(12).fill(0);
  let activeDays = 0, midnightDays = 0, prompts = 0, toolCalls = 0, interrupts = 0;
  let run2 = 0, currentStreak = 0;
  let longestStreak = { days: 0, from: "", to: "" };
  let totalMinutes = 0;
  let biggestDay = { date: "", prompts: 0, activeMinutes: 0 };
  const bySource2 = Object.fromEntries(sourceIds.map((source5) => [source5, { prompts: 0, sessions: 0, agentRuns: 0, share: 0 }]));
  for (const [i, date4] of dates.entries()) {
    const day = raw.days[date4];
    if (day) {
      prompts += day.prompts;
      toolCalls += day.tools;
      interrupts += day.interrupts;
      if (day.midnightPrompt) midnightDays++;
      for (const source5 of sourceIds) bySource2[source5].prompts += day.bySource[source5];
      const activeMinutes = BigInt("0x" + day.slots).toString(2).replaceAll("0", "").length * 15;
      totalMinutes += activeMinutes;
      if (day.prompts > biggestDay.prompts)
        biggestDay = { date: date4, prompts: day.prompts, activeMinutes };
    }
    if (daily[i]) {
      activeDays++;
      months[Number(date4.slice(5, 7)) - 1] += daily[i];
      run2++;
      if (run2 > longestStreak.days)
        longestStreak = { days: run2, from: dates[i - run2 + 1], to: date4 };
    } else run2 = 0;
    if (date4 === covered.at(-1)) currentStreak = run2;
  }
  let longestSession;
  for (const session of Object.values(raw.sessions)) {
    const { source: source5, start: start2, activity: activity2 } = session;
    if (session.prompts === 0) {
      bySource2[source5].agentRuns++;
      continue;
    }
    bySource2[source5].sessions++;
    const minutes = stretchMinutes(session);
    if (minutes === void 0) continue;
    const historyOnly = stretchFromHistory(session);
    const prompts2 = session.stretchPrompts ?? session.legacyPrompts ?? session.prompts;
    const winsTie = longestSession && minutes === longestSession.minutes && (!!longestSession.lowerBound !== !!historyOnly ? !historyOnly : prompts2 > longestSession.prompts);
    if (!longestSession || minutes > longestSession.minutes || winsTie)
      longestSession = { minutes, prompts: prompts2, project: stretchProject(session), start: start2, activity: activity2, ...historyOnly && { lowerBound: true } };
  }
  longestSession ??= { minutes: 0, prompts: 0 };
  longestSession.minutes = Math.min(longestSession.minutes, totalMinutes);
  for (const item of Object.values(bySource2)) item.share = prompts ? item.prompts / prompts : 0;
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
    bySource: bySource2,
    ...countSessions(raw),
    longestSession,
    hours: raw.hours,
    peakHours,
    growth: growth(raw, dates)
  };
}
function derive(raw, pricing) {
  const { cost, estimated } = costs(raw, pricing);
  const commits2 = { count: 0, added: 0, deleted: 0 };
  const projects = Object.entries(raw.projects).map(([label, p]) => {
    commits2.count += p.commitKeys.length;
    commits2.added += p.added;
    commits2.deleted += p.deleted;
    const sessions = p.sessions.map((key2) => raw.sessions[key2]).filter((s) => s?.prompts > 0 && s.project === label);
    return {
      label,
      sessions: sessions.length,
      cliSessions: sessions.length,
      activeDays: p.days.length,
      prompts: p.prompts,
      commits: p.commitKeys.length,
      added: p.added,
      deleted: p.deleted,
      peakHour: p.hours.some(Boolean) ? peak(p.hours, 1) : null,
      costUsd: cost.byProject[label],
      costEstimated: estimated.has(label)
    };
  }).sort((a, b) => b.activeDays - a.activeDays);
  const stats2 = {
    ...activity(raw),
    ...usage(raw),
    projects,
    commits: commits2,
    cost,
    phrases: raw.phrases,
    coverage: raw.coverage,
    badges: []
  };
  stats2.badges = computeBadges(stats2);
  return stats2;
}

// src/core/stats-file.ts
import { createHash as createHash3, randomUUID } from "node:crypto";
import { readFile as readFile2, writeFile, rename, rm } from "node:fs/promises";
import { hostname } from "node:os";

// src/core/parse-stats.ts
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
var source3 = (v) => sourceIds.some((id) => id === v);
var count3 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
var fields = ["input", "output", "cacheWrite", "cacheRead"];
function validCounts(t) {
  return isRecord(t) && fields.every((key2) => count3(t[key2])) && (t.cacheWrite1h === void 0 || count3(t.cacheWrite1h) && count3(t.cacheWrite) && t.cacheWrite1h <= t.cacheWrite);
}
function validTokens(t) {
  if (!validCounts(t)) return false;
  const long = t.longContext;
  if (long === void 0) return true;
  if (!validCounts(long) || !fields.every((key2) => long[key2] <= t[key2])) return false;
  const hour2 = t.cacheWrite1h ?? 0, longHour = long.cacheWrite1h ?? 0;
  return longHour <= hour2 && long.cacheWrite - longHour <= t.cacheWrite - hour2;
}
function tokenMap(value) {
  return isRecord(value) && Object.values(value).every(validTokens);
}
function dailyUsage2(day, projects) {
  const { bySource: bySource2, usageBySource } = day;
  return isRecord(bySource2) && Object.entries(bySource2).every(([key2, n]) => source3(key2) ? count3(n) : n === 0) && validPool(day, projects) && (usageBySource === void 0 || isRecord(usageBySource) && Object.entries(usageBySource).every(([key2, pool]) => source3(key2) && isRecord(pool) && validPool(pool, projects)));
}
function validPool({ promptsByProject, unlinkedByModel }, projects) {
  return (promptsByProject === void 0 || isRecord(promptsByProject) && Object.entries(promptsByProject).every(([key2, n]) => Object.hasOwn(projects, key2) && count3(n))) && (unlinkedByModel === void 0 || tokenMap(unlinkedByModel));
}
function hasAggregates(raw) {
  if (!isRecord(raw) || !isRecord(raw.projects)) return false;
  const projects = raw.projects;
  return Number.isInteger(raw.year) && typeof raw.timeZone === "string" && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings) && tokenMap(raw.models) && isRecord(raw.tokensBySource) && Object.keys(raw.tokensBySource).every(source3) && Object.values(raw.tokensBySource).every(tokenMap) && Object.values(projects).every((p) => isRecord(p) && tokenMap(p.tokensByModel)) && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && Object.keys(raw.coverage).every(source3) && isRecord(raw.days) && Object.values(raw.days).every((day) => isRecord(day) && validTokens(day.tokens) && dailyUsage2(day, projects) && typeof day.midnightPrompt === "boolean" && typeof day.slots === "string" && /^[0-9a-f]{24}$/i.test(day.slots)) && isRecord(raw.sessions) && Object.values(raw.sessions).every((s) => isRecord(s) && source3(s.source) && (s.historyOnly === void 0 || typeof s.historyOnly === "boolean") && (s.stretchProject == null || typeof s.stretchProject === "string") && (s.stretchHistoryOnly === void 0 || typeof s.stretchHistoryOnly === "boolean") && (s.transcriptMinutes === void 0 || typeof s.transcriptMinutes === "number" && Number.isFinite(s.transcriptMinutes) && s.transcriptMinutes >= 0) && (s.legacyPrompts === void 0 || count3(s.legacyPrompts) && count3(s.prompts) && s.legacyPrompts <= s.prompts) && (s.stretchPrompts === void 0 || count3(s.stretchPrompts) && count3(s.prompts) && s.stretchPrompts <= s.prompts) && typeof s.minutes === "number" && validTrace(s));
}
function rejectLegacyCache({ sessions }) {
  for (const key2 of Object.keys(sessions)) {
    if (/^cache:\d{4}-\d{2}-\d{2}$/.test(key2) && sessions[key2].source === "claude-code")
      throw new Error("This stats file was written by an older yearwoven. Run collect again on that machine.");
  }
}
function parseStatsFile(file) {
  if (!file || typeof file !== "object" || !("kind" in file) || file.kind !== "yearwoven.stats")
    throw new Error("Invalid stats file kind. Expected yearwoven.stats");
  if (!("schemaVersion" in file) || file.schemaVersion !== 1)
    throw new Error("Unsupported stats file schemaVersion. Expected 1");
  if (!("machine" in file) || typeof file.machine !== "string" || "machines" in file && (!Array.isArray(file.machines) || !file.machines.length || !file.machines.every((id) => typeof id === "string" && id.length)) || !("tool" in file) || typeof file.tool !== "string" || !("generatedAt" in file) || typeof file.generatedAt !== "string" || !("raw" in file) || !hasAggregates(file.raw))
    throw new Error("Incomplete yearwoven.stats file");
  const stats2 = file;
  rejectLegacyCache(stats2.raw);
  return { ...stats2, machines: stats2.machines ?? [stats2.machine] };
}

// src/core/stats-file.ts
function machineId() {
  return createHash3("sha256").update(hostname()).digest("hex").slice(0, 8);
}
function createStatsFile(raw, tool, machines) {
  const machine = machineId();
  return { kind: "yearwoven.stats", schemaVersion: 1, tool, machine, machines: machines ?? [machine], generatedAt: (/* @__PURE__ */ new Date()).toISOString(), raw };
}
async function writeStatsFile(path, f) {
  await writePrivate(path, JSON.stringify(f) + "\n");
}
async function writePrivate(path, text2) {
  const temp = path + "." + randomUUID();
  try {
    await writeFile(temp, text2, { flag: "wx", mode: 384 });
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

// src/core/scrub.ts
var marker = "\xABredacted\xBB";
var normalize = (text2) => text2.normalize("NFKC").replace(new RegExp("\\p{Cf}", "gu"), "");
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
var credentialFlag = /(?<!\S)(?:--(?:token|password|api-key|secret)|-p(?=\s+\S{4,}))\s+(?:"[^"\r\n]*"?|'[^'\r\n]*'?|\S+)/gi;
var mkdirFlag = /(?<=(?:^|(?<!\S)(?:;|&&|\|\||\|)[ \t])[ \t]*mkdir[ \t]+)-p[ \t]+/my;
var mkdirArgument = /([^ \t\r\n]+)[ \t]*/y;
function isRelativeMkdir(text2, start) {
  mkdirFlag.lastIndex = start;
  if (!mkdirFlag.test(text2)) return false;
  mkdirArgument.lastIndex = mkdirFlag.lastIndex;
  let match, hasPath = false;
  while (match = mkdirArgument.exec(text2)) {
    const arg = match[1];
    if ([";", "&&", "||", "|"].includes(arg)) break;
    if (!/^[A-Za-z0-9_.][A-Za-z0-9_./-]*$/.test(arg) || arg.split("/").includes("..")) return false;
    hasPath = true;
  }
  return hasPath;
}
var databaseClient = /\b(?:mysql|mariadb)\b/i;
var attachedPassword = /(?<![^\s"'`=;|&(])["']?-["']?p["']?(?=[^\s"'])(?!\d+:\d+)|(?<![^\s"'`=;|&(])--password=(?!(["'])\1(?:\s|$))(?=\S)/g;
function databasePasswords(text2, ranges) {
  for (const line of text2.matchAll(/[^\r\n\u2028\u2029]+/g)) {
    if (!databaseClient.test(line[0])) continue;
    attachedPassword.lastIndex = 0;
    const flag = attachedPassword.exec(line[0]);
    if (flag) ranges.push({ start: line.index + flag.index, end: line.index + line[0].length });
  }
}
var patterns2 = [
  /\bauthorization:\s*(?:basic|bearer)\s+\S+/gi,
  credentialFlag,
  // Home names and path components can contain spaces, quotes and operators.
  // Keep the entire uncertain tail private, including for bare home names.
  /["'`]?(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\r\n]*/gi,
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
function identityPatterns({ redact = [] } = {}) {
  return new Set(redact.map(normalize).filter(Boolean).map((term) => {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(?<![\\p{L}\\p{N}_])" + literal + "(?![\\p{L}\\p{N}_])", "giu");
  }));
}
function createScrubber(options2) {
  const identities2 = identityPatterns(options2);
  const checks = [...patterns2, ...identities2];
  return (raw) => {
    const text2 = normalize(raw);
    const ranges = [];
    databasePasswords(text2, ranges);
    for (const pattern of checks) {
      let match;
      while (match = pattern.exec(text2)) {
        if (pattern === credentialFlag) {
          if (isRelativeMkdir(text2, match.index)) continue;
          const value = /^(?:-p|--(?:token|password|api-key|secret))\s+(?=--)/i.exec(match[0]);
          if (value) pattern.lastIndex = match.index + value[0].length;
        }
        if (identities2.has(pattern)) pattern.lastIndex = match.index + (match[0].codePointAt(0) > 65535 ? 2 : 1);
        if (pattern === phone && match[1]) continue;
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue;
        if (pattern === longToken && !looksLikeToken(match[0])) continue;
        const start = match.index + (pattern === assignment ? match[1].length : 0);
        ranges.push({ start, end: match.index + match[0].length });
      }
    }
    let result = "", offset = 0;
    for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
      if (start >= offset) result += text2.slice(offset, start) + marker;
      offset = Math.max(offset, end);
    }
    return result + text2.slice(offset);
  };
}

// src/core/digest.ts
var DIGEST_LIMIT = 2e5;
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
  const privateLabel = (label) => clean(label) !== label;
  const months = Array.from({ length: 12 }, () => ({ unique: /* @__PURE__ */ new Map(), count: 0 }));
  const projects = /* @__PURE__ */ new Map();
  function excerpt(raw) {
    const line = raw.split(/[\r\n\u2028\u2029]/, 1)[0].trim();
    if ([...line].length < 12) return "";
    const text2 = [...clean(line)].slice(0, 120).join("").replace(/«[^»]*$/, "").trim();
    return [...text2].length >= 12 ? text2 : "";
  }
  function addProject(label, text2) {
    if (!projects.has(label)) projects.set(label, /* @__PURE__ */ new Set());
    projects.get(label).add(text2);
  }
  function add(month, source5, raw, label) {
    const text2 = excerpt(raw);
    if (!text2) return;
    const project2 = label && !privateLabel(label) ? label : void 0;
    const group = months[month - 1];
    group.count++;
    if (project2) addProject(project2, text2);
    const sample = { month, source: source5, ...project2 && { project: project2 }, text: text2 };
    const previous = group.unique.get(text2);
    if (!previous || compareSamples(sample, previous) < 0) group.unique.set(text2, sample);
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
  function finish(year, available, transcripts3) {
    const digest2 = {
      kind: "yearwoven.digest",
      schemaVersion: 1,
      year,
      profile: "cli",
      samples: [],
      projects: [],
      statKeys: [...statKeys],
      available,
      transcripts: transcripts3
    };
    let remaining = DIGEST_LIMIT - bytes(digest2) - 1;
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
    const groups = months.map(({ unique, count: count4 }) => {
      const pool = [], alternatives = [];
      for (const sample of shuffle([...unique.values()].sort(compareSamples))) {
        if (attributed.has(sample.text)) alternatives.push(sample);
        else pool.push(sample);
        attributed.add(sample.text);
      }
      return { pool, alternatives, count: count4, taken: 0 };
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
    const text2 = excerpt(raw);
    if (text2 && !privateLabel(label)) addProject(label, text2);
  }
  return { add, finish, project };
}
async function buildDigest(events, seed, options2 = {}) {
  const samples = sampler(seed, options2);
  let year = options2.year;
  let builder;
  for await (const event of events) {
    const date4 = new Date(event.ts);
    year ??= date4.getFullYear();
    if (!options2.stats) builder ??= new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
    builder?.add(event);
    if (event.kind !== "prompt" || date4.getFullYear() !== year) continue;
    if (event.text) samples.add(date4.getMonth() + 1, event.source, event.text, event.project);
  }
  if (builder && options2.coverage)
    for (const [source5, range2] of Object.entries(options2.coverage)) builder.setCoverage(source5, range2);
  const stats2 = options2.stats ?? (builder && derive(builder.result(), defaultPricing));
  const values = stats2 && statValues(stats2);
  const ranges = {};
  for (const source5 of sourceIds) {
    const range2 = stats2?.coverage[source5];
    if (range2?.transcriptFrom) ranges[source5] = [range2.transcriptFrom, range2.transcriptTo ?? range2.to];
  }
  const nonzero = Object.keys(transcriptStats).filter((key2) => stats2 && transcriptStats[key2](stats2));
  return samples.finish(year ?? (/* @__PURE__ */ new Date()).getFullYear(), canonicalStatKeys.filter((key2) => values?.get(key2)), { ranges, nonzero });
}
function mergeDigests(files, options2) {
  const year = files[0].year;
  const samples = sampler(year, options2);
  for (const file of files) {
    if (file.year !== year) throw new Error("Cannot merge different years");
    for (const s of file.samples) samples.add(s.month, s.source, s.text, s.project);
    for (const p of file.projects) for (const text2 of p.samples) samples.project(p.label, text2);
  }
  const available = new Set(files.flatMap((file) => file.available ?? []));
  const keys2 = Object.keys(transcriptStats);
  if (files.some((file) => !file.transcripts)) {
    if (files.length > 1) for (const key2 of keys2) available.delete(key2);
    return samples.finish(year, canonicalStatKeys.filter((key2) => available.has(key2)));
  }
  const dates = new Set(calendar(year));
  const coverage2 = {};
  const ranges = {};
  for (const source5 of sourceIds) {
    for (const file of files) {
      const pair = file.transcripts?.ranges?.[source5];
      if (!Array.isArray(pair) || !dates.has(pair[0]) || !dates.has(pair[1]) || pair[0] > pair[1]) continue;
      const previous = ranges[source5];
      const from = previous && previous[0] < pair[0] ? previous[0] : pair[0];
      const to = previous && previous[1] > pair[1] ? previous[1] : pair[1];
      ranges[source5] = [from, to];
      coverage2[source5] = { from, transcriptFrom: from, to };
    }
  }
  const nonzero = keys2.filter((key2) => files.some((f) => Array.isArray(f.transcripts?.nonzero) && f.transcripts.nonzero.includes(key2)));
  for (const key2 of keys2) available.delete(key2);
  if (transcriptCoverage(coverage2).available) for (const key2 of nonzero) available.add(key2);
  return samples.finish(year, canonicalStatKeys.filter((key2) => available.has(key2)), { ranges, nonzero });
}

// src/core/merge.ts
function mergeRecords(a, b, combine) {
  const result = /* @__PURE__ */ Object.create(null);
  for (const [key2, value] of Object.entries(a))
    result[key2] = Object.hasOwn(b, key2) ? combine(value, b[key2], key2) : structuredClone(value);
  for (const [key2, value] of Object.entries(b))
    if (!Object.hasOwn(a, key2)) result[key2] = structuredClone(value);
  return result;
}
function sumCounts(a, b) {
  const result = Object.assign(/* @__PURE__ */ Object.create(null), a);
  for (const key2 of Object.keys(b)) result[key2] = (result[key2] ?? 0) + b[key2];
  return result;
}
function sumTokens(a, b) {
  const result = structuredClone(a);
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
    ...mergeUsage(a, b),
    ...(a.usageBySource || b.usageBySource) && {
      usageBySource: mergeRecords(a.usageBySource ?? {}, b.usageBySource ?? {}, mergeUsage)
    },
    midnightPrompt: a.midnightPrompt || b.midnightPrompt
  };
}
function mergeUsage(a, b) {
  return {
    ...(a.promptsByProject || b.promptsByProject) && {
      promptsByProject: sumCounts(a.promptsByProject ?? {}, b.promptsByProject ?? {})
    },
    ...(a.unlinkedByModel || b.unlinkedByModel) && {
      unlinkedByModel: mergeRecords(a.unlinkedByModel ?? {}, b.unlinkedByModel ?? {}, sumTokens)
    }
  };
}
function mergeSession(a, b) {
  const project = [a.project, b.project].sort()[0];
  const recorded = (s) => s.stretchPrompts ?? s.activity?.reduce((sum, n) => sum + n, 0) ?? -1;
  const tracePrompts = (s) => s.stretchPrompts ?? s.legacyPrompts ?? s.prompts;
  const [trace] = [a, b].sort((x, y) => {
    const left = stretchMinutes(x), right = stretchMinutes(y);
    const xLabel = stretchProject(x) ?? "", yLabel = stretchProject(y) ?? "";
    return Number(y.prompts > 0) - Number(x.prompts > 0) || Number(left === void 0) - Number(right === void 0) || Number(stretchFromHistory(x)) - Number(stretchFromHistory(y)) || (right ?? -1) - (left ?? -1) || y.minutes - x.minutes || recorded(y) - recorded(x) || (x.start ?? "Z").localeCompare(y.start ?? "Z") || String(x.activity).localeCompare(String(y.activity)) || tracePrompts(y) - tracePrompts(x) || xLabel.localeCompare(yLabel) || (xLabel < yLabel ? -1 : xLabel > yLabel ? 1 : 0);
  });
  const historyOnly = a.historyOnly && b.historyOnly;
  const totals = [a, b].map(transcriptMinutes).filter((n) => n !== void 0);
  const elapsedMinutes = trace.elapsedMinutes ?? (trace.start ? void 0 : stretchMinutes(trace));
  return {
    source: a.source,
    first: Math.min(a.first, b.first),
    last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts),
    tools: Math.max(a.tools, b.tools),
    ...historyOnly && { historyOnly: true },
    ...!historyOnly && stretchFromHistory(trace) && { stretchHistoryOnly: true },
    ...totals.length > 0 && { transcriptMinutes: Math.max(...totals) },
    ...(a.interrupts || b.interrupts) && { interrupts: Math.max(a.interrupts ?? 0, b.interrupts ?? 0) },
    ...trace.stretchPrompts !== void 0 ? { stretchPrompts: trace.stretchPrompts } : { legacyPrompts: trace.legacyPrompts ?? trace.prompts },
    ...stretchProject(trace) !== project && { stretchProject: stretchProject(trace) ?? null },
    ...trace.start && { start: trace.start },
    ...trace.activity && { activity: [...trace.activity] },
    ...elapsedMinutes !== void 0 && { elapsedMinutes },
    minutes: trace.minutes,
    ...project !== void 0 && { project }
  };
}
function uniqueCommits(projects) {
  const seen = /* @__PURE__ */ new Set();
  for (const label of Object.keys(projects).sort()) {
    const p = projects[label];
    const commitKeys = p.commitKeys.filter((key2) => {
      if (seen.has(key2)) return false;
      seen.add(key2);
      return true;
    });
    if (commitKeys.length === p.commitKeys.length) continue;
    const ratio = commitKeys.length / p.commitKeys.length;
    const kept = { ...p, commitKeys };
    if (p.commitLines) kept.commitLines = Object.fromEntries(commitKeys.map((k) => [k, p.commitLines[k]]));
    for (const field of ["added", "deleted"])
      kept[field] = kept.commitLines ? commitKeys.reduce((n, k) => n + kept.commitLines[k][field], 0) : Math.round(p[field] * ratio);
    projects[label] = kept;
  }
}
function mergeProject(a, b) {
  const commitKeys = union(a.commitKeys, b.commitKeys);
  const exact = (!a.commitKeys.length || !!a.commitLines) && (!b.commitKeys.length || !!b.commitLines);
  const lines2 = exact && commitKeys.length ? mergeRecords(a.commitLines ?? {}, b.commitLines ?? {}, (x, y) => ({
    added: Math.max(x.added, y.added),
    deleted: Math.max(x.deleted, y.deleted)
  })) : void 0;
  function total(field) {
    if (lines2) return commitKeys.reduce((sum, key2) => sum + lines2[key2][field], 0);
    return overlap ? Math.max(a[field], b[field]) : a[field] + b[field];
  }
  const overlap = commitKeys.length < a.commitKeys.length + b.commitKeys.length;
  return {
    sessions: union(a.sessions, b.sessions),
    days: union(a.days, b.days),
    commitKeys,
    prompts: a.prompts + b.prompts,
    tools: a.tools + b.tools,
    hours: sumHours(a.hours, b.hours),
    tokensByModel: mergeRecords(a.tokensByModel, b.tokensByModel, sumTokens),
    ...lines2 && { commitLines: lines2 },
    added: total("added"),
    deleted: total("deleted")
  };
}
function mergeCoverage(a, b) {
  const result = {
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to
  };
  const first = [a.transcriptFrom, b.transcriptFrom].sort()[0];
  if (first !== void 0) {
    result.transcriptFrom = first;
    const last = [a, b].filter((c) => c.transcriptFrom).map((c) => c.transcriptTo ?? c.to).sort().at(-1);
    if (last < result.to) result.transcriptTo = last;
  }
  return result;
}
var overlapNote = "Overlapping sessions. Some totals may be doubled.";
function mergeStatsFiles(files) {
  return mergeStatsWithMachines(files).raw;
}
function canonicalContent(raw, legacy) {
  return JSON.stringify(raw, (_, value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const strip = legacy?.has(value);
    return Object.fromEntries(Object.keys(value).sort().filter((key2) => !strip || key2 !== "longContext" && key2 !== "cacheWrite1h").map((key2) => [key2, value[key2]]));
  });
}
function legacyContent(raw, content) {
  const detailed = /* @__PURE__ */ new Set();
  function include(t) {
    if (t.longContext !== void 0 || t.cacheWrite1h !== void 0) detailed.add(t);
  }
  Object.values(raw.models).forEach(include);
  for (const models of Object.values(raw.tokensBySource)) Object.values(models).forEach(include);
  for (const project of Object.values(raw.projects)) Object.values(project.tokensByModel).forEach(include);
  for (const day of Object.values(raw.days)) {
    include(day.tokens);
    for (const pool of [day, ...Object.values(day.usageBySource ?? {})])
      Object.values(pool.unlinkedByModel ?? {}).forEach(include);
  }
  return detailed.size ? canonicalContent(raw, detailed) : content;
}
var machineIds = (file) => file.machines ?? [file.machine];
function historyVersion(raw, content) {
  const labels = /* @__PURE__ */ new Map();
  let base = raw;
  for (const [id, session] of Object.entries(raw.sessions)) {
    if (session.stretchProject === void 0) continue;
    if (base === raw) base = { ...raw, sessions: { ...raw.sessions } };
    labels.set(id, session.stretchProject);
    base.sessions[id] = { ...session };
    delete base.sessions[id].stretchProject;
  }
  const priced = labels.size ? canonicalContent(base) : content;
  const legacy = legacyContent(base, priced);
  return { content, legacy, priced, labels };
}
function includesVersion(candidate2, older) {
  if (older.priced !== older.legacy && candidate2.priced !== older.priced) return false;
  for (const [id, label] of older.labels)
    if (candidate2.labels.get(id) !== label) return false;
  return true;
}
function uniqueHistories(files) {
  if (files.length === 1) return files;
  const exact = /* @__PURE__ */ new Map();
  const versions = /* @__PURE__ */ new Map();
  for (const file of files) {
    const content = canonicalContent(file.raw);
    const copies = exact.get(content);
    if (copies) {
      copies.push(file);
      continue;
    }
    exact.set(content, [file]);
    const version = historyVersion(file.raw, content);
    const group = versions.get(version.legacy) ?? [];
    group.push(version);
    versions.set(version.legacy, group);
  }
  const histories = /* @__PURE__ */ new Map();
  for (const group of versions.values()) {
    const richest = group.filter((v) => !group.some((other) => other !== v && includesVersion(other, v)));
    for (const version of group) {
      const matches = richest.filter((v) => includesVersion(v, version));
      const id = matches.length === 1 ? matches[0].content : version.content;
      const copies = histories.get(id) ?? [];
      copies.push(...exact.get(version.content));
      histories.set(id, copies);
    }
  }
  const required = /* @__PURE__ */ new Set();
  for (const [first, ...copies] of histories.values()) {
    const common2 = new Set(machineIds(first));
    for (const copy2 of copies) {
      if (!common2.size) break;
      const ids = new Set(machineIds(copy2));
      for (const id of common2) if (!ids.has(id)) common2.delete(id);
    }
    for (const id of common2) required.add(id);
  }
  const extra = (file) => machineIds(file).filter((id) => !required.has(id)).length;
  const key2 = (file) => JSON.stringify([[...machineIds(file)].sort(), file.machine]);
  return Array.from(histories, ([id, group]) => {
    const owner = group.reduce((a, b) => {
      const difference = extra(a) - extra(b);
      return difference < 0 || difference === 0 && key2(a) <= key2(b) ? a : b;
    });
    return { ...owner, raw: exact.get(id)[0].raw };
  });
}
function mergeStatsWithMachines(files) {
  if (!files.length) throw new Error("Expected at least one stats file");
  for (const file of files) rejectLegacyCache(file.raw);
  const unique = uniqueHistories(files);
  const machines = [...new Set(unique.flatMap(machineIds))].sort();
  const raws = unique.map(({ raw, machine }) => ({
    ...raw,
    warnings: raw.warnings.map((message) => `[${machine}] ${message}`)
  }));
  const collisions = /* @__PURE__ */ new Set();
  const merged = raws.reduce((a, b) => {
    if (a.year !== b.year) throw new Error(`Cannot merge different years (${a.year} and ${b.year})`);
    return {
      // Growth assigns absolute session bounds to dates. Keep local day buckets intact.
      year: a.year,
      timeZone: a.timeZone === b.timeZone ? a.timeZone : "UTC",
      days: mergeRecords(a.days, b.days, mergeDay),
      hours: sumHours(a.hours, b.hours),
      sessions: mergeRecords(a.sessions, b.sessions, (x, y, key2) => {
        collisions.add(key2);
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
  if (raws.length > 1) uniqueCommits(merged.projects);
  if (collisions.size || raws.some((r) => r.overlap)) merged.overlap = true;
  if (collisions.size)
    merged.warnings.push(`${collisions.size} sessions appear in more than one stats file; their per-day counts may be doubled`);
  if (raws.some((raw) => raw.timeZone !== merged.timeZone))
    merged.warnings.push(`Stats files use different time zones. Using ${merged.timeZone}`);
  return { raw: merged, machines };
}
function merge(files, options2) {
  if (!files.length) throw new Error("Expected at least one file");
  if (files.every((f) => f.kind === "yearwoven.digest")) return mergeDigests(files, options2);
  if (files.every((f) => f.kind === "yearwoven.stats")) return mergeStatsFiles(files);
  throw new Error("Cannot merge stats and digests together");
}

// src/core/yearbook.ts
var record2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var shape = (fields2) => (v) => record2(v) && Object.entries(fields2).every(([key2, valid2]) => valid2(v[key2]));
var optional = (check2) => (v) => v === void 0 || check2(v);
var list = (check2, size) => (v) => Array.isArray(v) && (size === void 0 || v.length === size) && v.every(check2);
var boolean = (v) => typeof v === "boolean";
var text = (v) => typeof v === "string";
var number2 = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
var counts = (v) => record2(v) && Object.values(v).every(number2);
var keys = (names, check2) => shape(Object.fromEntries(names.map((k) => [k, check2])));
var date3 = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
var dateOrEmpty = (v) => v === "" || date3(v);
var source4 = (v) => sourceIds.some((id) => id === v);
var bySource = (check2) => (v) => record2(v) && keys(sourceIds, check2)(v) && Object.entries(v).every(([key2, value]) => source4(key2) || value === 0 || record2(value) && Object.values(value).every((n) => n === 0));
var range = shape({ from: date3, to: date3, transcriptFrom: optional(date3), transcriptTo: optional(date3) });
var coverage = (v) => record2(v) && Object.keys(v).every(source4) && Object.values(v).every(range);
var hour = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 24;
var tokens = keys(["input", "output", "cacheRead", "cacheWrite"], number2);
var tier = shape({ public: text, reveal: text });
var enrichment = shape({
  schemaVersion: (v) => v === 1,
  topics: list(shape({ category: text, label: text, match: list(text), count: optional(number2) })),
  categoryCounts: optional(counts),
  eras: list(shape({ from: date3, to: date3, label: tier })),
  rapidFire: list(shape({ stat: (v) => typeof v === "string" && statKeys.includes(v), line: tier })),
  title: optional(shape({ text, emoji: optional(text), why: tier })),
  growth: optional(tier),
  bigOne: optional(tier)
});
var stats = shape({
  activeHours: number2,
  activeDays: number2,
  currentStreak: number2,
  sessions: number2,
  agentRuns: number2,
  prompts: number2,
  toolCalls: number2,
  interrupts: number2,
  midnightDays: optional(number2),
  mcpToolCalls: optional(number2),
  longestStreak: shape({ days: number2, from: dateOrEmpty, to: dateOrEmpty }),
  daily: (v) => list(number2, 365)(v) || list(number2, 366)(v),
  hours: list(number2, 24),
  peakHours: list(hour, 2),
  months: list(number2, 12),
  coverage,
  biggestDay: shape({ date: dateOrEmpty, prompts: number2, activeMinutes: number2 }),
  longestSession: (v) => record2(v) && validTrace(v) && shape({ lowerBound: optional(boolean), minutes: number2, prompts: number2, project: optional(text) })(v),
  bySource: bySource(keys(["sessions", "agentRuns", "prompts", "share"], number2)),
  models: list(shape({ name: text, family: (v) => typeof v === "string" && (v === "other" || modelNames.has(v)), tokens, messages: number2 })),
  tokens: (v) => tokens(v) && shape({ total: number2 })(v),
  cost: shape({ usd: number2, byModel: counts, bySource: bySource(number2), byProject: counts, unpriced: list(text), asOf: dateOrEmpty }),
  toolCategories: keys(["edit", "read", "search", "shell", "web", "agent", "other"], number2),
  phrases: keys(phraseKeys, number2),
  projects: list(shape({
    label: text,
    sessions: number2,
    cliSessions: optional(number2),
    activeDays: number2,
    prompts: number2,
    commits: number2,
    added: number2,
    deleted: number2,
    peakHour: (v) => v === null || hour(v),
    costUsd: number2,
    costEstimated: optional(boolean)
  })),
  commits: keys(["count", "added", "deleted"], number2),
  growth: keys(["sessionMinutes", "autonomy", "interruptsPerSession"], shape({ early: number2, late: number2 })),
  badges: list(shape({
    id: (v) => typeof v === "string" && badgeNames.has(v),
    tier: optional((v) => v === 1 || v === 2 || v === 3),
    value: number2
  }))
});
var valid = shape({
  kind: (v) => v === "yearwoven.yearbook",
  schemaVersion: (v) => v === 1,
  meta: shape({
    year: (v) => typeof v === "number" && Number.isInteger(v) && v >= 1e3 && v <= 9999,
    generatedAt: text,
    sources: list(source4),
    machines: number2,
    tool: text,
    coverage,
    timeZone: text,
    overlap: optional((v) => typeof v === "boolean")
  }),
  stats,
  enrichment: optional(enrichment)
});
function parseYearbook(input) {
  if (!valid(input)) throw new Error("Expected a yearwoven.yearbook v1 file");
  const book = input;
  const badges = book.stats.badges.map((b) => ({ ...b, name: badgeNames.get(b.id) }));
  return { ...book, stats: { ...book.stats, badges } };
}

// src/cli/args.ts
var usage2 = `Usage:
  yearwoven  (collect, then build --open)
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]\u2026 [--no-git]
  yearwoven merge [--year 2026] <stats\u2026 | digests\u2026> [--out <file>]
  yearwoven digest [--no-git] [--profile cli] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven apply [--year 2026] <enrichment.json> [--show-terms] [--stats <file>]\u2026 [--out <yearbook.json>] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven build [--year 2026] [--yearbook <file> | --stats <file>[,<file>\u2026]\u2026] [--out <dir>] [--public [--no-cost]] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file (previous year in January).
    Use --public to omit Reveal data for hosting. Review the page before publishing.
    Add --no-cost to leave prices and the Show cost switch out of the hosted page.
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`;
var UsageError = class extends Error {
};
var buildDefaults = { host: "127.0.0.1", port: 4173 };
var options = {
  collect: ["--year", "--out", "--claude-dir", "--codex-dir", "--git-email", "--no-git"],
  merge: ["--year", "--out"],
  digest: ["--no-git", "--profile", "--out", "--year", "--claude-dir", "--codex-dir"],
  apply: ["--year", "--show-terms", "--stats", "--out", "--claude-dir", "--codex-dir"],
  build: ["--year", "--yearbook", "--stats", "--out", "--public", "--no-cost", "--open", "--host", "--port"]
};
function isCommand(name3) {
  return Object.hasOwn(options, name3);
}
function defaultYear(now = /* @__PURE__ */ new Date()) {
  if (now.getMonth() !== 0) return now.getFullYear();
  const year = now.getFullYear() - 1;
  console.error("January default: using the previous year (" + year + "). Override with --year.");
  return year;
}
function parseArgs(argv) {
  const [command = "collect", ...args] = argv;
  if (command === "--help" || command === "-h") return { command: "help" };
  if (!isCommand(command)) throw new UsageError("Unknown command: " + command);
  const allowed = options[command];
  const files = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--help" || flag === "-h") return { command: "help" };
    if (!flag.startsWith("-")) {
      files.push(flag);
      continue;
    }
    if (!allowed.includes(flag)) throw new UsageError("Unknown flag: " + flag);
    if (flags.has(flag) && flag !== "--git-email" && flag !== "--stats")
      throw new UsageError("Duplicate flag: " + flag);
    if (flag === "--no-git" || flag === "--open" || flag === "--public" || flag === "--no-cost" || flag === "--show-terms") {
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
  const sources = {
    claudeDir: get("--claude-dir"),
    codexDir: get("--codex-dir")
  };
  const requested = year ? Number(year) : void 0;
  const stats2 = (flags.get("--stats") ?? []).flatMap((value) => value.split(","));
  if (stats2.includes("")) throw new UsageError("Expected a file for --stats");
  switch (command) {
    case "collect": {
      return {
        command,
        out,
        ...sources,
        year: requested ?? defaultYear(),
        thenBuild: !argv.length,
        noGit: flags.has("--no-git"),
        gitEmails: flags.get("--git-email") ?? []
      };
    }
    case "merge":
      if (!files.length) throw new UsageError("Expected at least one stats or digest file");
      return { command, year: requested, out, files };
    case "digest":
      if (flags.has("--profile") && get("--profile") !== "cli") throw new UsageError("Expected profile cli");
      return { command, out, ...sources, year: requested ?? defaultYear(), noGit: flags.has("--no-git") };
    case "apply":
      if (files.length !== 1) throw new UsageError("Expected one enrichment file");
      return {
        command,
        year: requested,
        out,
        showTerms: flags.has("--show-terms"),
        enrichment: files[0],
        stats: stats2,
        ...sources
      };
    case "build": {
      if (flags.has("--no-cost") && !flags.has("--public")) throw new UsageError("--no-cost requires --public");
      const yearbook = get("--yearbook");
      if (yearbook && stats2.length) throw new UsageError("Choose either --yearbook or --stats");
      const port = get("--port") ?? String(buildDefaults.port);
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError("Expected a port from 1 to 65535");
      return {
        command,
        year: requested,
        out,
        yearbook,
        stats: stats2,
        open: flags.has("--open"),
        ...flags.has("--no-cost") && { noCost: true },
        ...flags.has("--public") && { publicOnly: true },
        host: get("--host") ?? buildDefaults.host,
        port: Number(port)
      };
    }
  }
}

// src/cli/digest.ts
import { mkdir as mkdir2, open as open2 } from "node:fs/promises";
import { homedir as homedir5, userInfo } from "node:os";
import { dirname as dirname5, join as join4 } from "node:path";

// src/core/sources/git.ts
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { homedir as homedir3 } from "node:os";
import { basename as basename3, dirname as dirname3, resolve as resolve2 } from "node:path";
import { promisify } from "node:util";
var run = promisify(execFile);
async function git(args, maxBuffer = 64 * 1024 * 1024) {
  const { stdout } = await run("git", ["-c", "fetch.negotiationAlgorithm=noop", ...args], {
    maxBuffer,
    // Empty transport allowlist also covers Git versions predating GIT_NO_LAZY_FETCH.
    env: { ...process.env, LC_ALL: "C", GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" }
  });
  return stdout.replace(/\r?\n$/, "");
}
function* commits(log, project) {
  let event;
  for (const line of log.split("\n")) {
    const header = /^([a-f0-9]{40,64})\t(\d+)$/.exec(line);
    if (header) {
      if (event) yield event;
      const key2 = header[1].slice(0, 12);
      event = {
        source: "claude-code",
        kind: "commit",
        sessionKey: "git:" + key2,
        ts: Number(header[2]) * 1e3,
        project,
        commit: { key: key2, added: 0, deleted: 0 }
      };
      continue;
    }
    const counts2 = /^(\d+)\t(\d+)\t/.exec(line);
    if (counts2 && event?.commit) {
      event.commit.added += Number(counts2[1]);
      event.commit.deleted += Number(counts2[2]);
    }
  }
  if (event) yield event;
}
function absentLocation(error) {
  if (!(error instanceof Error) || !("stderr" in error) || typeof error.stderr !== "string") return false;
  return error.stderr.startsWith("fatal: not a git repository (or any ") || /^fatal: cannot change to .*: (No such file or directory|Not a directory)\n$/.test(error.stderr);
}
async function resolveProjectRoots(cwds, labels, requireIdentities = false) {
  const gitDirs = /* @__PURE__ */ new Set();
  const repos = /* @__PURE__ */ new Map();
  let skipped = 0;
  for (const cwd of new Set(cwds.map((path) => resolve2(path)))) {
    let known = false;
    try {
      const revParse = (flag) => git(["-C", cwd, "rev-parse", "--path-format=absolute", flag]);
      const commonDir = await revParse("--git-common-dir");
      known = true;
      const common2 = await realpath(commonDir);
      if (requireIdentities) {
        gitDirs.add(common2);
        gitDirs.add(await revParse("--absolute-git-dir"));
      }
      let label = repos.get(common2);
      if (!label) {
        let root = dirname3(common2);
        if (basename3(common2) !== ".git") {
          root = await revParse("--is-bare-repository") === "true" ? common2 : await revParse("--show-toplevel");
        }
        label = projectLabel(root, homedir3(), labels);
        repos.set(common2, label);
      }
      labels.set(cwd, label);
    } catch (error) {
      if (requireIdentities && (known || !absentLocation(error)))
        throw new Error("Could not read Git identities for redaction");
      skipped++;
    }
  }
  return { repos, gitDirs, skipped };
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
  const start = Date.UTC(opts.year - 1, 11, 31);
  const end = Date.UTC(opts.year + 1, 0, 2);
  const args = [
    "log",
    "--branches",
    "--no-merges",
    "--since=" + (opts.year - 1) + "-01-01T00:00:00Z",
    "--fixed-strings",
    "--pretty=%H%x09%at"
  ];
  let skipped = roots.skipped;
  let oversized = 0, partial = 0, branchesOnly = 0;
  let configured = authors.size > 0;
  for (const [common2, label] of roots.repos) {
    let log;
    try {
      const dir = ["--git-dir", common2];
      async function config(...query) {
        try {
          return await git([...dir, "config", ...query]);
        } catch (error) {
          if (error instanceof Error && "code" in error && error.code === 1) return "";
          throw error;
        }
      }
      const local = new Set(authors);
      const email = (await config("user.email")).trim();
      if (email) local.add(email);
      if (!local.size) {
        skipped++;
        continue;
      }
      configured = true;
      const promisor = await config("--name-only", "--get-regexp", "^(remote\\..*\\.promisor|extensions\\.partialclone)$");
      let trees = "";
      try {
        trees = await git([...dir, "worktree", "list", "--porcelain", "-z"]);
      } catch {
      }
      const detached = [...trees.matchAll(/\0HEAD ([a-f0-9]{40,64})\0detached\0/g)].map((m) => m[1]);
      const walk = (tips) => git([
        ...dir,
        ...args,
        ...Array.from(local, (e) => "--author=<" + e + ">"),
        ...promisor ? [] : ["--numstat"],
        ...tips,
        "--"
      ], opts.logMaxBuffer);
      try {
        log = await walk(detached);
      } catch (error) {
        if (!detached.length) throw error;
        log = await walk([]);
        branchesOnly++;
      }
      if (promisor) partial++;
    } catch (error) {
      if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") oversized++;
      else skipped++;
      continue;
    }
    for (const event of commits(log, label)) {
      if (event.ts >= start && event.ts < end) yield event;
    }
  }
  if (!configured) {
    opts.onWarn("No Git email configured, skipping commits");
    return;
  }
  if (branchesOnly) opts.onWarn("Detached history omitted for repos: " + branchesOnly);
  if (partial) opts.onWarn("Line counts omitted for partial clones: " + partial);
  if (oversized) opts.onWarn(`${oversized} ${oversized === 1 ? "repo" : "repos"} skipped: git output too large`);
  if (skipped) opts.onWarn("Skipped Git locations: " + skipped);
}

// src/cli/paths.ts
import { realpathSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir as homedir4 } from "node:os";
import { basename as basename4, dirname as dirname4, isAbsolute, join as join3, relative, resolve as resolve3, sep } from "node:path";
function physicalPath(path) {
  const suffix = [];
  for (; ; ) {
    try {
      return join3(realpathSync.native(path), ...suffix);
    } catch {
      const parent = dirname4(path);
      if (parent === path) return void 0;
      suffix.unshift(basename4(path));
      path = parent;
    }
  }
}
function displayPath(path) {
  const quote = (value) => /^[\w./-]+$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'";
  const inside = (value) => !isAbsolute(value) && value !== ".." && !value.startsWith(".." + sep);
  let home = homedir4();
  let destination = resolve3(path);
  const hasParent = path.split(sep).includes("..");
  if (hasParent || !inside(relative(home, destination))) {
    const actual = physicalPath(path);
    const physicalHome = physicalPath(home);
    if (!actual || !physicalHome) return "[unavailable path]";
    if (hasParent && physicalPath(destination) !== actual) destination = actual;
    if (!inside(relative(home, destination))) {
      home = physicalHome;
      if (inside(relative(home, actual))) destination = actual;
    }
  }
  const fromHome = relative(home, destination);
  if (inside(fromHome) && (isAbsolute(path) || !inside(relative(home, "."))))
    return fromHome ? "~/" + quote(fromHome) : "~";
  const fromCwd = relative(".", destination) || ".";
  return quote(fromCwd.startsWith("-") ? "./" + fromCwd : fromCwd);
}
function displayError(error) {
  if (error instanceof Error && "path" in error && typeof error.path === "string") {
    const code = "code" in error ? error.code : "File error";
    const dest = "dest" in error && typeof error.dest === "string" ? " -> " + displayPath(error.dest) : "";
    return code + " " + displayPath(error.path) + dest;
  }
  if (process.env.YEARWOVEN_DEBUG === "1" && error instanceof Error) return error.stack ?? error.message;
  return error instanceof Error ? error.message : String(error);
}
function outputDir(year) {
  return join3(homedir4(), "yearwoven", String(year));
}
function collectPath(year, machine = machineId()) {
  return join3(outputDir(year), `stats.${machine}.json`);
}
async function saveStats(raw, out, command, machines) {
  const file = createStatsFile(raw, "yearwoven", machines);
  const path = out ?? (command === "collect" ? collectPath(raw.year, file.machine) : join3(outputDir(raw.year), "stats.json"));
  await mkdir(dirname4(path), { recursive: true, mode: 448 });
  await writeStatsFile(path, file);
  return path;
}

// src/cli/digest.ts
async function discoverRoots(year, labels = /* @__PURE__ */ new Map(), claudeDir = join4(homedir5(), ".claude"), codexDir = join4(homedir5(), ".codex")) {
  return resolveProjectRoots([...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year)], labels, true);
}
async function identities(gitDirs = []) {
  const redact = [userInfo().username];
  async function read(args) {
    for (const key2 of ["user.name", "user.email"]) {
      try {
        const stdout = await git([...args, "--get-all", key2]);
        redact.push(...stdout.trim().split(/\r?\n/));
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 1 && "stdout" in error && error.stdout === "" && "stderr" in error && error.stderr === "") continue;
        throw new Error("Could not read Git identities for redaction");
      }
    }
  }
  await read(["config"]);
  for (const repo of gitDirs) {
    const config = ["--git-dir", repo, "config"];
    await read(config);
    await read([...config, "--local"]);
  }
  return [...new Set(redact)];
}
async function saveDigest(file, out) {
  const path = out ?? join4(outputDir(file.year), "digest.json");
  await mkdir2(dirname5(path), { recursive: true, mode: 448 });
  const json = JSON.stringify(file) + "\n";
  const handle = await open2(path, "w", 384);
  try {
    await handle.chmod(384);
    await handle.writeFile(json);
  } finally {
    await handle.close();
  }
  console.error(`${displayPath(path)} (${Buffer.byteLength(json)} bytes, ${file.samples.length} samples)`);
  console.error("Review this file before giving it to an AI \u2014 it contains short excerpts of your prompts.");
}
async function digest({
  year,
  out,
  noGit,
  claudeDir = join4(homedir5(), ".claude"),
  codexDir = join4(homedir5(), ".codex")
}) {
  const labels = /* @__PURE__ */ new Map();
  const roots = noGit ? void 0 : await discoverRoots(year, labels, claudeDir, codexDir);
  let warnings = 0;
  const coverage2 = {};
  const opts = (source5) => ({
    year,
    labels,
    includeText: true,
    onWarn: () => warnings++,
    onCoverage: (range2) => {
      coverage2[source5] = range2;
    }
  });
  async function* events() {
    yield* claudeCodeEvents(claudeDir, opts("claude-code"));
    yield* codexEvents(codexDir, opts("codex"));
    if (roots) yield* gitEvents(roots, [], { year, labels, onWarn: () => warnings++ });
  }
  const file = await buildDigest(events(), year, { year, coverage: coverage2, redact: await identities(roots?.gitDirs) });
  if (warnings) console.error("Source warnings: " + warnings);
  await saveDigest(file, out);
}

// src/cli/merge.ts
import { readFile as readFile3 } from "node:fs/promises";
async function readInput(path) {
  try {
    return JSON.parse(await readFile3(path, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${displayPath(path)}`, { cause: error });
    throw error;
  }
}
async function readStatsInput(path, collectYear) {
  try {
    return parseStatsFile(await readInput(path));
  } catch (error) {
    if (error.code === "ENOENT") {
      const advice = collectYear === void 0 ? "Check the --stats path or run yearwoven collect --out with the requested filename." : `Please run yearwoven collect --year ${collectYear} first.`;
      throw new Error(`Missing stats file ${displayPath(path)}. ${advice}`, { cause: error });
    }
    throw error;
  }
}
function record3(value) {
  return !!value && typeof value === "object";
}
function isDigest(f) {
  return record3(f) && f.kind === "yearwoven.digest" && f.schemaVersion === 1 && Number.isInteger(f.year) && f.profile === "cli" && Array.isArray(f.statKeys) && f.statKeys.every((k) => typeof k === "string") && (f.available === void 0 || Array.isArray(f.available) && f.available.every((k) => typeof k === "string")) && Array.isArray(f.samples) && f.samples.every((s) => record3(s) && typeof s.month === "number" && Number.isInteger(s.month) && s.month >= 1 && s.month <= 12 && typeof s.source === "string" && sourceIds.some((id) => id === s.source) && typeof s.text === "string" && (s.project === void 0 || typeof s.project === "string")) && Array.isArray(f.projects) && f.projects.every((p) => record3(p) && typeof p.label === "string" && Array.isArray(p.samples) && p.samples.every((t) => typeof t === "string"));
}
async function readMergeInput(path) {
  const file = await readInput(path);
  if (!record3(file) || file.kind !== "yearwoven.digest") return parseStatsFile(file);
  if (!isDigest(file)) throw new Error("Invalid digest file " + displayPath(path));
  return file;
}
async function merge2(args) {
  const files = await Promise.all(args.files.map(readMergeInput));
  const roots = files.every((f) => f.kind === "yearwoven.digest") ? await discoverRoots(files[0].year) : void 0;
  const options2 = roots && { redact: await identities(roots.gitDirs) };
  const { raw, machines } = files.every((f) => f.kind === "yearwoven.stats") ? mergeStatsWithMachines(files) : { raw: merge(files, options2) };
  if (args.year && args.year !== raw.year) throw new Error("Input year does not match --year");
  if ("kind" in raw) return saveDigest(raw, args.out);
  await saveStats(raw, args.out, "merge", machines);
  if (raw.overlap) console.error(overlapNote);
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
import { BlockList, isIP } from "node:net";
import { extname, isAbsolute as isAbsolute2, join as join5, relative as relative2, sep as sep2 } from "node:path";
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
async function sendFile(root, url2, head, res) {
  const missing = () => res.writeHead(404, headers).end();
  try {
    const path = decodeURIComponent(url2.split("?")[0]);
    if (!path.startsWith("/") || path.startsWith("//") || /[\\:\0]/.test(path) || path.split("/").some((part) => part.startsWith(".")))
      return missing();
    const file = await realpath2(join5(root, path === "/" ? "index.html" : path.slice(1)));
    const local = relative2(root, file);
    if (isAbsolute2(local) || local.split(sep2).some((part) => part.startsWith("."))) return missing();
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
    if (process.env.YEARWOVEN_DEBUG === "1") console.error(displayError(error));
  }
}
async function serve(out, host = buildDefaults.host, port = buildDefaults.port) {
  const root = await realpath2(out);
  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...headers, Allow: "GET, HEAD" }).end();
      return;
    }
    void sendFile(root, req.url ?? "", req.method === "HEAD", res);
  });
  for (let candidate2 = port; ; candidate2++) {
    try {
      server.listen(candidate2, host);
      await once(server, "listening");
      break;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || candidate2 >= Math.min(port + 20, 65535))
        throw error;
    }
  }
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
  return { server, port: address.port, address: address.address };
}
function openBrowser(url2) {
  const warn = () => console.error("Could not open a browser. Open the URL above manually.");
  try {
    const child = process.platform === "win32" ? spawn("cmd.exe", ["/c", "start", "", url2], { stdio: "ignore" }) : spawn(process.platform === "darwin" ? "open" : "xdg-open", [url2], { stdio: "ignore" });
    child.once("error", warn);
    child.once("exit", (code) => {
      if (code !== 0) warn();
    });
    child.unref();
  } catch {
    warn();
  }
}
var loopbackAddresses = new BlockList();
loopbackAddresses.addSubnet("127.0.0.0", 8);
loopbackAddresses.addAddress("::1", "ipv6");
function isLoopback(host) {
  const family = isIP(host);
  return host === "localhost" || family !== 0 && loopbackAddresses.check(host, family === 6 ? "ipv6" : "ipv4");
}
async function openStory(out, host = buildDefaults.host, requested = buildDefaults.port) {
  const { server, port, address } = await serve(out, host, requested);
  process.once("SIGINT", () => {
    server.close();
    server.closeAllConnections();
  });
  const loopback = isLoopback(address);
  const wildcard = address === "0.0.0.0" || address === "::";
  const name3 = wildcard ? "localhost" : address.includes(":") ? `[${address}]` : address;
  const url2 = `http://${name3}:${port}`;
  console.log(url2);
  console.error(`Viewer running (PID ${process.pid}). Stop it with: kill ${process.pid}`);
  if (!loopback) console.error("The folder is reachable on your network.");
  if (wildcard || loopback) openBrowser(url2);
}

// src/cli/build.ts
async function readYearbook(path) {
  const text2 = await readFile4(path, "utf8");
  let book;
  try {
    book = JSON.parse(text2);
  } catch (error) {
    throw new Error(`Invalid JSON in ${displayPath(path)}`, { cause: error });
  }
  return parseYearbook(book);
}
async function loadStats(paths, year, report = console.error) {
  const collectYear = paths.length ? void 0 : year ?? defaultYear();
  if (collectYear !== void 0) {
    paths = [collectPath(collectYear)];
    report("Using default stats file: " + displayPath(paths[0]));
  }
  const files = await Promise.all(paths.map((path) => readStatsInput(path, collectYear)));
  const { raw, machines } = mergeStatsWithMachines(files);
  if (year && year !== raw.year) throw new Error("Stats year does not match --year");
  if (raw.overlap) report(overlapNote);
  const stats2 = derive(raw, defaultPricing);
  const sources = Object.keys(stats2.coverage);
  const book = {
    kind: "yearwoven.yearbook",
    schemaVersion: 1,
    stats: stats2,
    meta: {
      year: raw.year,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      sources,
      machines: machines.length,
      ...raw.overlap && { overlap: true },
      tool: "yearwoven",
      coverage: stats2.coverage,
      timeZone: raw.timeZone
    }
  };
  return { book: parseYearbook(book), sessions: raw.sessions };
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
  if (book.kind === "yearwoven.public" && (!("stats" in book) || !book.stats.cost))
    template = template.replace(/<label><input id="cost"[^>]*> Show cost<\/label>/, "");
  const json = JSON.stringify(book).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029").replaceAll("__YEARBOOK__", "\\u005f_YEARBOOK__");
  const html = template.replace("__YEARBOOK__", () => json);
  if (html === template || html.includes("__YEARBOOK__"))
    throw new Error("Expected exactly one __YEARBOOK__ placeholder in viewer.html. Please run pnpm build");
  return html;
}
async function build({ stats: stats2, year, yearbook, publicOnly, noCost, out = "./yearwoven-out", open: open4, host, port }) {
  const book = yearbook ? await readYearbook(yearbook) : (await loadStats(stats2, year)).book;
  if (year && book.meta.year !== year) throw new Error("Yearbook year does not match --year");
  const names = publicOnly && hasPublicWording(book, noCost) ? await identities() : [];
  const html = await render(publicOnly ? publicPayload(book, names, noCost) : book);
  const path = join6(out, "index.html");
  out = dirname6(path);
  await mkdir3(dirname6(out), { recursive: true, mode: 448 });
  let created = false;
  try {
    await mkdir3(out, { mode: 448 });
    created = true;
  } catch (error) {
    if (error.code !== "EEXIST" || !(await stat3(out)).isDirectory()) throw error;
  }
  if (process.platform !== "win32" && (created || basename5(await realpath3(out)) === "yearwoven-out"))
    await chmod(out, 448);
  await writePrivate(path, html);
  console.error("Wrote " + displayPath(path));
  if (publicOnly) console.error("This page is meant for hosting. Review it before publishing.");
  else console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.");
  if (open4) await openStory(out, host, port);
}

// src/cli/apply.ts
async function readEnrichment(path) {
  const file = await open3(path, "r");
  try {
    const bytes2 = Buffer.alloc(enrichmentLimit + 1);
    let size = 0;
    while (size < bytes2.length) {
      const { bytesRead } = await file.read(bytes2, size, bytes2.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > enrichmentLimit) throw new Error("Enrichment exceeds 256 KB");
    return bytes2.toString("utf8", 0, size);
  } finally {
    await file.close();
  }
}
function hint(reason) {
  if (reason === "truncated") return "shorten the Reveal label to 48 characters";
  if (reason === "invalid category") return "remove braces and numbers from the category";
  if (reason === "sensitive category") return "use Personal or omit this topic";
  if (reason === "counted locally") return "remove count and supply only keywords";
  if (reason === "duplicate stat") return "choose a different available stat";
  if (reason.includes("stat") || reason.includes("placeholder")) return "use an available {statKey} matching the declared stat";
  if (reason.includes("keyword")) return "supply 1\u201312 keywords of 3\u201348 characters";
  if (reason.includes("era") || reason.includes("year")) return "use non-overlapping ISO dates in the digest year";
  if (reason.startsWith("ignored")) return "reduce the list to the indicated limit";
  if (reason.startsWith("expected")) return "match the field type and limits in ENRICHMENT.md";
  return "use broader public wording without identifiers";
}
async function apply({
  enrichment: enrichment2,
  year: requested,
  showTerms,
  stats: stats2,
  out,
  claudeDir = join7(homedir6(), ".claude"),
  codexDir = join7(homedir6(), ".codex")
}) {
  const raw = await readEnrichment(enrichment2);
  const messages = [];
  const { book, sessions } = await loadStats(stats2, requested, (message) => messages.push(message));
  const { year } = book.meta;
  const paths = /* @__PURE__ */ new Map();
  const { value, dropped, totals } = parseEnrichment(raw, year, paths);
  const labels = /* @__PURE__ */ new Map();
  const roots = await discoverRoots(year, labels, claudeDir, codexDir);
  const guard = { projectLabels: [], extraTerms: await identities(roots.gitDirs) };
  for (const message of messages) console.error(message);
  const terms = /* @__PURE__ */ new Map();
  const guarded = applyEnrichment(book.stats, value, guard, dropped, paths, !showTerms ? void 0 : (path2, term) => terms.set(path2, guard.extraTerms.includes(term) ? "[your git identity]" : term.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")));
  let warnings = 0;
  const opts = {
    year,
    includeText: true,
    labels,
    onWarn: () => warnings++,
    onCoverage: () => {
    }
  };
  async function* localEvents() {
    yield* claudeCodeEvents(claudeDir, opts);
    yield* codexEvents(codexDir, opts);
  }
  async function* events() {
    for await (const event of localEvents()) {
      const session = sessions[event.sessionKey];
      if (session?.prompts && session.source === event.source && session.first <= event.ts && event.ts <= session.last)
        yield event;
    }
  }
  book.enrichment = await countTopics(guarded, events());
  const path = out ?? join7(dirname7(stats2[0] ?? collectPath(year)), "yearbook.json");
  await mkdir4(dirname7(path), { recursive: true, mode: 448 });
  const file = await open3(path, "w", 384);
  try {
    await file.chmod(384);
    await file.writeFile(JSON.stringify(book) + "\n");
  } finally {
    await file.close();
  }
  if (warnings) console.error("Source warnings: " + warnings);
  for (const { path: path2, reason } of dropped) {
    const term = terms.get(path2);
    const detail = reason === "project" ? "public line matches project label" : reason === "topic" ? "public line matches private term" : reason;
    const action = reason === "truncated" ? "Adjusted" : "Dropped";
    console.error(`${action} ${path2}: ${detail}${term ? " '" + term + "'" : ""}. Hint: ${hint(reason)}`);
  }
  const { topics, eras, rapidFire } = guarded;
  const broad = rapidFire.filter((f) => f.line.public).length;
  const fallbacks = ["title", "bigOne", "growth"].filter((key2) => !guarded[key2] || dropped.some((d) => d.path.startsWith(key2 + ".")));
  console.error(`Topics kept ${topics.length}/${totals.topics}. Eras kept ${eras.length}/${totals.eras}.`);
  if (topics.length) console.error("Topic matches: " + book.enrichment.topics.map((t) => t.count).join(", "));
  console.error(`Rapid-fire: ${broad} public, ${rapidFire.length - broad} reveal-only, ${totals.rapidFire - rapidFire.length} dropped`);
  console.error("Fallbacks: " + (fallbacks.join(", ") || "none"));
  const shown = displayPath(path);
  console.error("Wrote " + shown);
  console.error("yearwoven build --yearbook " + shown + " --open");
}

// src/cli/collect.ts
import { readFile as readFile5 } from "node:fs/promises";
import { homedir as homedir7 } from "node:os";
import { join as join8 } from "node:path";
async function needsCleanupTip(dir, builder) {
  try {
    const settings = JSON.parse(await readFile5(join8(dir, "settings.json"), "utf8"));
    return !(settings && typeof settings === "object" && "cleanupPeriodDays" in settings && typeof settings.cleanupPeriodDays === "number" && settings.cleanupPeriodDays > 365);
  } catch (error) {
    if (error.code !== "ENOENT") builder.warn("Could not read Claude Code settings");
    return true;
  }
}
async function collect(args) {
  const { year } = args;
  const claudeDir = args.claudeDir ?? join8(homedir7(), ".claude");
  const codexDir = args.codexDir ?? join8(homedir7(), ".codex");
  const builder = new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const labels = /* @__PURE__ */ new Map();
  const roots = args.noGit ? void 0 : await resolveProjectRoots([
    ...await claudeCodeCwds(claudeDir),
    ...await codexCwds(codexDir, year)
  ], labels);
  const options2 = (source5) => ({
    year,
    labels,
    onWarn: (message) => builder.warn(message),
    onCoverage: (coverage2) => builder.setCoverage(source5, coverage2),
    onProgress: (files) => console.error(`${source5}: ${files} files`)
  });
  for await (const event of claudeCodeEvents(claudeDir, options2("claude-code"))) builder.add(event);
  for await (const event of codexEvents(codexDir, options2("codex"))) builder.add(event);
  if (roots) {
    for await (const event of gitEvents(roots, args.gitEmails, { year, labels, onWarn: (message) => builder.warn(message) })) builder.add(event);
  }
  const raw = builder.result();
  const tip = raw.coverage["claude-code"] && await needsCleanupTip(claudeDir, builder);
  const path = await saveStats(raw, args.out, "collect");
  const sources = Object.entries(raw.coverage);
  console.error("Sources: " + sources.length);
  for (const [source5, dates] of sources) {
    const transcript = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : "";
    console.error(`${source5}: ${dates.from} to ${dates.to}${transcript}`);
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
      console.log(usage2);
      return 0;
    case "collect": {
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
    case "apply":
      await apply(args);
      return 0;
  }
}
try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof UsageError) {
    console.error(error.message + "\n" + usage2);
    process.exitCode = 2;
  } else {
    const message = displayError(error);
    console.error(process.env.YEARWOVEN_DEBUG === "1" ? message : "yearwoven: " + message.replace(/[\r\n]+/g, " "));
    process.exitCode = 1;
  }
}
