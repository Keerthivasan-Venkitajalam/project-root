#!/usr/bin/env node
import { createRequire as __cr } from 'node:module';
const require = __cr(import.meta.url);
import {
  CLIENTS,
  NAMES,
  RULES,
  RULE_IDS,
  VERSION,
  WEIGHTS,
  change,
  clean,
  colours,
  connect,
  count,
  crit,
  define_REPORT_default,
  init_define_REPORT,
  plain,
  summary,
  text
} from "./chunk-2JQHLJOQ.mjs";

// src/main.ts
init_define_REPORT();

// src/cli.ts
init_define_REPORT();
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";

// src/help.ts
init_define_REPORT();
var HELP = `Four reviewers look at one web page in the browser you have, check each other, and agree on one list.

  critwall <address or file.html>      review a page
  critwall checks                      list every check and what it is held against
  critwall mcp                         run as an MCP server on stdin and stdout
  critwall connect <agent>             how to add it to claude, codex, kiro or other

  --html <file>        write the report as one HTML file, with pictures
  --json [file]        write the review as JSON (to stdout without a file)
  --only <names>       aesthetic, flow, accessibility, persona (comma between them)
  --fail-on <weight>   exit with 1 at: stops (default), slows, look, never
  --memory <folder>    where to keep what the last review said (default .critwall)
  --no-memory          do not compare with the last review, and keep nothing
  --interact           also press safe buttons and hover menus, to check dialogs, menus and messages
  --model <name>       experimental: a local model finds text in pictures and lists doubts about wording,
                       for example qwen3.5:2b in Ollama (crops of the page go to --endpoint)
  --browser <name>     chrome, msedge or chromium (default: the first one found)
  --words <model>      let a model rephrase the findings, for example llama3.2 in Ollama
  --endpoint <url>     an OpenAI-compatible address (default http://localhost:11434/v1)

It never types or sends a form. Without --interact it never presses a button either.`;

// src/report/html.ts
init_define_REPORT();
import { createHash } from "node:crypto";

// src/report/assets.ts
init_define_REPORT();
async function assets() {
  if (typeof define_REPORT_default !== "undefined") return define_REPORT_default;
  const { reportAssets } = await import(new URL("../../scripts/assets.mjs", import.meta.url).href);
  return reportAssets();
}

// src/report/list.ts
init_define_REPORT();

// src/report/marks.ts
init_define_REPORT();
var ORDER = ["aesthetic", "flow", "accessibility", "persona"];
var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
var n = (v) => String(Math.round(v * 10) / 10);
function hand(seed) {
  let s = seed || 1;
  return (by) => {
    s = s * 16807 % 2147483647;
    return (s / 2147483647 - 0.5) * 2 * by;
  };
}
function ring(r, w) {
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  const [rx, ry] = [r.w / 2 + 12 + Math.min(18, r.w * 0.04), r.h / 2 + 10 + Math.min(10, r.h * 0.12)];
  const steps = 18;
  const pts = Array.from({ length: steps + 4 }, (_, i) => {
    const a = -2.2 + i / steps * Math.PI * 2;
    const drift = 1 + i / steps * 0.05;
    return [cx + Math.cos(a) * rx * drift + w(2), cy + Math.sin(a) * ry * drift + w(2)];
  });
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++)
    d += `Q${n(pts[i][0])} ${n(pts[i][1])} ${n((pts[i][0] + pts[i + 1][0]) / 2)} ${n((pts[i][1] + pts[i + 1][1]) / 2)}`;
  return `<path pathLength="1" d="${d}"/>`;
}
function dimension(r) {
  const [x0, x1, y] = [r.x - 2, r.x + r.w + 2, r.y + r.h + 9];
  const t = (x) => `M${n(x)} ${n(r.y - 4)}V${n(y + 7)}M${n(x - 5)} ${n(y + 5)}L${n(x + 5)} ${n(y - 5)}`;
  return `<path pathLength="1" d="M${n(x0 - 8)} ${n(y)}H${n(x1 + 8)}${t(x0)}${t(x1)}"/>`;
}
function route(r) {
  const [x0, y0, x1, y1] = [r.x - 7, r.y - 7, r.x + r.w + 7, r.y + r.h + 7];
  const c = Math.min(16, (x1 - x0) / 3, (y1 - y0) / 2);
  return `<path pathLength="1" d="M${n(x0)} ${n(y0 + c)}V${n(y0)}H${n(x0 + c)}M${n(x1 - c)} ${n(y0)}H${n(x1)}V${n(y0 + c)}M${n(x1)} ${n(y1 - c)}V${n(y1)}H${n(x1 - c)}M${n(x0 + c)} ${n(y1)}H${n(x0)}V${n(y1 - c)}M${n(x0 - 32)} ${n(y0 - 20)}L${n(x0 - 4)} ${n(y0 - 4)}m-14 0h14v-13"/>`;
}
var touched = (r) => `<rect class="dash" x="${n(r.x - 8)}" y="${n(r.y - 8)}" width="${n(r.w + 16)}" height="${n(r.h + 16)}" rx="14"/>`;
var DRAW = { aesthetic: dimension, flow: route, accessibility: ring, persona: touched };
var pen = (by) => `<svg class="pen pen-${by}" viewBox="0 -10 68 48" aria-hidden="true">${DRAW[by]({ x: by === "flow" ? 42 : 20, y: by === "aesthetic" ? 5 : by === "flow" ? 19 : 12, w: by === "flow" ? 10 : 26, h: by === "flow" ? 8 : 10 }, hand(7))}</svg>`;
function sheets(findings, w, h) {
  const svg = { aesthetic: "", flow: "", accessibility: "", persona: "" };
  let numbers2 = "";
  const taken = [];
  findings.forEach((f, i) => {
    const drawn = f.places.filter((p) => p.rect.w > 0 && p.rect.y < h && p.rect.x < w).slice(0, 12);
    for (const [k, p] of drawn.entries()) {
      const r = { x: Math.max(10, p.rect.x), y: Math.max(10, p.rect.y), w: Math.min(p.rect.w, w - p.rect.x - 10), h: Math.min(p.rect.h, h - p.rect.y - 10) };
      const whole = r.h > 420 || r.w * r.h > w * 380;
      if (!whole) for (const by of f.by) svg[by] += `<g class="mark ${f.weight}" data-id="${esc(f.id)}">${DRAW[by](r, hand(i * 31 + k * 7 + 3))}</g>`;
      if (k > 0) continue;
      let at = { x: Math.min(w - 24, Math.max(24, r.x - 6)), y: Math.max(24, r.y - 10) };
      for (let tries = 0; tries < 12 && taken.some((t) => Math.hypot(t.x - at.x, t.y - at.y) < 42); tries++) at = { x: at.x + 42, y: at.y };
      if (at.x > w - 24) at = { x: w - 24, y: at.y + 42 };
      taken.push(at);
      numbers2 += `<g class="tag ${f.weight}" data-id="${esc(f.id)}" data-by="${f.by.join(" ")}" transform="translate(${n(at.x)} ${n(at.y)})"><g><circle r="15"/><text y="6">${i + 1}</text></g></g>`;
    }
  });
  return { svg, numbers: numbers2 };
}

// src/report/list.ts
var GLYPH = {
  stops: '<svg class="w" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"/></svg>',
  slows: '<svg class="w half" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 2a6 6 0 0 1 0 12z"/></svg>',
  look: '<svg class="w open" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/></svg>'
};
var link = (source) => {
  const m = /^(.*?)\s*(https:\/\/\S+)$/.exec(source);
  return m ? `<a href="${esc(m[2])}">${esc(m[1])}</a>` : esc(source);
};
var spoken = (o) => `<li class="${o.verdict}"><b>${NAMES[o.by]}</b> ${esc(o.how)}: ${esc(o.measured)}. <i>${o.verdict === "confirms" ? "Agrees." : "Objects."}</i></li>`;
var team = (by) => by.map((b) => NAMES[b]).join(" and ");
function item(f, i, r) {
  const p = f.places[0];
  const twin = r.findings.some((x) => x !== f && x.title === f.title);
  const more = [twin && p.text ? `\u201C${p.text}\u201D` : "", change(r, f.id).trim().replace(/[()]/g, "")].filter(Boolean).join(", ");
  return `<li class="finding ${f.weight}" data-id="${esc(f.id)}"><details><summary><span class="num">${i + 1}</span><span class="what">${esc(f.title)}${more ? ` <small>${esc(more)}</small>` : ""}</span><span class="weight">${GLYPH[f.weight]}${WEIGHTS[f.weight]}</span></summary>
<div class="proof">${f.picture ? `<img src="${f.picture}" alt="The place on the page, cut out">` : ""}<p class="at">${p.text ? `\u201C${esc(p.text)}\u201D ` : ""}<code>${esc(p.selector)}</code>${f.places.length > 1 ? ` and ${f.places.length - 1} more` : ""}</p>
<dl><dt>Measured</dt><dd>${esc(f.measured)}</dd><dt>Limit</dt><dd>${esc(f.limit)}. ${link(f.source)}</dd><dt>Fix</dt><dd>${esc(f.fix)}</dd><dt>For</dt><dd>${esc(f.who)}</dd></dl>
<ul class="said"><li><b>${team(f.by)}</b> measured this.</li>${f.opinions.map(spoken).join("")}</ul>${f.note ? `<p class="note">${esc(f.note)}</p>` : ""}</div></details></li>`;
}
function list(r) {
  const since = r.since ? `<details class="since"><summary><b>${r.since.fixed.length} fixed</b>, ${r.since.fresh.length} new, ${r.since.still.length} still there</summary><ul>${r.since.fixed.map((f) => `<li><s>${esc(f.title)}</s>${f.text ? ` \u201C${esc(f.text)}\u201D` : ""}</li>`).join("")}</ul></details>` : "";
  const tally = ["stops", "slows", "look"].map((w) => `<li>${GLYPH[w]}<b>${count(r, w)}</b> ${count(r, w) === 1 ? WEIGHTS[w] : WEIGHTS[w].replace("s someone", " someone")}</li>`).join("");
  const objected = r.objected.length ? `<details class="aside"><summary>${r.objected.length} taken off the list</summary><p>One reviewer said it, another measured it and objected.</p><ul>${r.objected.map((f) => `<li><b>${esc(f.title)}</b> <code>${esc(f.places[0].selector)}</code> ${esc(f.measured)}.<ul class="said">${f.opinions.map(spoken).join("")}</ul></li>`).join("")}</ul></details>` : "";
  return `${since}<ul class="tally">${tally}</ul><ol class="list">${r.findings.map((f, i) => item(f, i, r)).join("") || '<li class="none">Nothing to put on the list.</li>'}</ol>${objected}<details class="aside"><summary>${r.unjudged.length} things nobody here could judge</summary><ul>${r.unjudged.map((u) => `<li><b>${esc(u.what)}.</b> ${esc(u.why)}</li>`).join("")}</ul></details>`;
}
var tabs = (r) => ORDER.map((by) => {
  const n2 = r.findings.filter((f) => f.by.includes(by)).length;
  return `<button type="button" class="tab" data-sheet="${by}" aria-pressed="true">${pen(by)}<span>${NAMES[by]}</span><b>${n2}</b></button>`;
}).join("");
var overlay = (r, w, h) => {
  const s = sheets(r.findings, w, h);
  const svg = (inside) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin meet" aria-hidden="true">${inside}</svg>`;
  return `${ORDER.map((by) => `<div class="trace trace-${by}" data-sheet="${by}">${svg(s.svg[by])}</div>`).join("")}<div class="trace numbers">${svg(s.numbers)}</div>`;
};

// src/report/html.ts
async function page(r) {
  const { css, js } = await assets();
  const name = esc(r.title || "A page with no title");
  const web = /^https?:/i.test(r.page);
  const wall = r.shot ? `<section class="wall" aria-label="The page on the wall"><div class="tabs">${tabs(r)}</div><div class="view" tabindex="0" role="region" aria-label="The page with the marks on it"><div class="pinned" data-w="${r.shot.w}"><img src="${r.shot.src}" width="${r.shot.w}" height="${r.shot.h}" alt="The page as it was reviewed">${overlay(r, r.shot.w, r.shot.h)}</div></div></section>` : "";
  const words = r.words ? `<p class="words">${esc(r.words.model)} rephrased the findings. ${r.words.dropped.length} of its ${r.words.kept + r.words.dropped.length} sentences did not point at one and were dropped.</p>` : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-${createHash("sha256").update(js).digest("base64")}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}, reviewed</title>
<style>${css}</style>
</head>
<body>
<main class="drawing">
<header class="block"><div><h1>${name}</h1>${web ? `<a href="${esc(r.page)}">${esc(r.page)}</a>` : `<p>${esc(r.page)}</p>`}</div><p><span class="label">Agreed</span>${summary(r)}</p><p><span class="label">Reviewed</span>${esc(r.when.slice(0, 16).replace("T", " "))} UTC</p><p><span class="label">By</span>critwall ${esc(r.version)}, in ${(r.took / 1e3).toFixed(1)} s</p></header>
<div class="room">${wall}<section class="agreed" aria-label="The list">${words}${list(r)}</section></div>
</main>
<script>${js}</script>
</body>
</html>
`;
}

// src/words.ts
init_define_REPORT();
var brief = (f) => ({
  id: f.id,
  what: f.title,
  element: f.places[0].text || f.places[0].selector,
  places: f.places.length,
  measured: f.measured,
  limit: f.limit,
  fix: f.fix,
  who: f.who,
  weight: f.weight
});
var ASK = `You get the findings of a design review as JSON. Each has an id.
Answer with JSON only: {"notes":[{"id":"<id from the list>","text":"<one plain sentence that says what to change and why>"}]}
Put the most useful change first. Use only facts and numbers from that finding. Do not add findings, praise or advice of your own.`;
var numbers = (s) => s.match(/\d+(?:\.\d+)?/g) ?? [];
function sift(answer, findings) {
  const notes = /* @__PURE__ */ new Map();
  const dropped = [];
  let list2;
  try {
    list2 = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1)).notes;
  } catch {
    return { notes, dropped: answer.trim() ? [answer.trim().slice(0, 200)] : [] };
  }
  if (!Array.isArray(list2)) return { notes, dropped: [answer.trim().slice(0, 200)] };
  for (const n2 of list2) {
    const said = typeof n2?.text === "string" ? n2.text.replace(/\s+/g, " ").trim() : "";
    const f = findings.find((x) => x.id === n2?.id);
    const known = f ? new Set(numbers(JSON.stringify(brief(f)))) : /* @__PURE__ */ new Set();
    if (!f || !said || said.length > 400 || notes.has(f.id) || numbers(said).some((x) => !known.has(x))) dropped.push(said || JSON.stringify(n2).slice(0, 200));
    else notes.set(f.id, said);
  }
  return { notes, dropped };
}
async function withWords(r, m) {
  if (!r.findings.length) return r;
  const key = m.key ?? process.env.CRITWALL_KEY;
  const res = await fetch(`${m.endpoint.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...key ? { authorization: `Bearer ${key}` } : {} },
    body: JSON.stringify({
      model: m.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: ASK },
        { role: "user", content: JSON.stringify(r.findings.map(brief)) }
      ]
    }),
    signal: AbortSignal.timeout(m.timeout ?? 12e4)
  });
  if (!res.ok) throw new Error(`${m.endpoint} answered ${res.status}`);
  const answer = (await res.json()).choices?.[0]?.message?.content ?? "";
  const { notes, dropped } = sift(clean(answer), r.findings);
  const order = [...notes.keys()];
  const at = (f) => order.includes(f.id) ? order.indexOf(f.id) : order.length;
  const weight = { stops: 0, slows: 1, look: 2 };
  const findings = r.findings.map((f) => notes.has(f.id) ? { ...f, note: notes.get(f.id) } : f).sort((a, b) => weight[a.weight] - weight[b.weight] || at(a) - at(b));
  return { ...r, findings, words: { model: m.model, kept: notes.size, dropped } };
}

// src/cli.ts
var TEAM = ["aesthetic", "flow", "accessibility", "persona"];
async function main(argv, out = (s) => void process.stdout.write(`${s}
`), err = (s) => void process.stderr.write(`${s}
`)) {
  const args = argv.map(
    (a, i) => a === "--json" && (argv[i + 1] === void 0 || argv[i + 1].startsWith("-") || !/\.json$/i.test(argv[i + 1])) ? "--json=-" : a
  );
  let v;
  try {
    v = read(args);
  } catch (e) {
    err(`${e.message}
Try critwall --help`);
    return 2;
  }
  const { values: o, positionals: p } = v;
  if (o.version) {
    out(VERSION);
    return 0;
  }
  if (o.help || !p.length) {
    out(`critwall ${VERSION}
${HELP}`);
    return p.length || o.help ? 0 : 2;
  }
  if (p[0] === "checks") {
    for (const id of RULE_IDS) out(`${id.padEnd(20)} ${RULES[id].by.padEnd(14)} ${RULES[id].title}. ${RULES[id].source}`);
    return 0;
  }
  if (p[0] === "connect") {
    const who = p[1] ?? "";
    if (!CLIENTS.includes(who) || p.length > 2) {
      err(`Which agent? critwall connect <${CLIENTS.join("|")}>`);
      return 2;
    }
    out(connect(who, resolve(process.argv[1] ?? "critwall")));
    return 0;
  }
  if (p[0] === "mcp") {
    const { serve } = await import("./mcp-O27IRRA5.mjs");
    await serve();
    return 0;
  }
  const only = o.only?.split(",").map((s) => s.trim());
  const wrong = only?.find((x) => !TEAM.includes(x)) ?? (["stops", "slows", "look", "never"].includes(o["fail-on"]) ? void 0 : o["fail-on"]);
  if (wrong !== void 0 || p.length > 1) {
    err(wrong === void 0 ? "One page at a time." : `\u201C${wrong}\u201D is not one of the choices. Try critwall --help`);
    return 2;
  }
  try {
    let r = await crit({
      page: p[0],
      memory: o["no-memory"] ? null : o.memory,
      shot: Boolean(o.html),
      ...only ? { only } : {},
      ...o.interact ? { interact: true } : {},
      ...o.model ? { model: { name: o.model, endpoint: o.endpoint } } : {},
      ...o.browser ? { channel: o.browser } : {}
    });
    if (o.words) {
      try {
        r = await withWords(r, { model: o.words, endpoint: o.endpoint });
      } catch (e) {
        err(`No words from ${o.words}: ${e.message}. The findings below are as measured.`);
      }
    }
    if (o.html) writeFileSync(o.html, await page(r));
    const slim = JSON.stringify(
      { ...r, shot: void 0, findings: r.findings.map(({ picture: _, ...f }) => f), objected: r.objected.map(({ picture: _, ...f }) => f) },
      null,
      2
    );
    if (o.json === "-") out(slim);
    else {
      if (o.json) writeFileSync(o.json, `${slim}
`);
      out(text(r, process.stdout.isTTY && !process.env.NO_COLOR ? colours : plain));
      if (o.html) out(`Report: ${o.html}`);
    }
    const broke = r.unjudged.filter((u) => u.broke);
    for (const u of broke) err(`The review is not complete. ${u.what}: ${u.why}`);
    if (broke.length) return 2;
    const order = ["stops", "slows", "look"];
    const bar = order.indexOf(o["fail-on"]);
    return r.findings.some((f) => order.indexOf(f.weight) <= bar) ? 1 : 0;
  } catch (e) {
    err(e.message);
    return 2;
  }
}
function read(args) {
  return parseArgs({
    args,
    allowPositionals: true,
    options: {
      html: { type: "string" },
      json: { type: "string" },
      only: { type: "string" },
      "fail-on": { type: "string", default: "stops" },
      memory: { type: "string", default: ".critwall" },
      "no-memory": { type: "boolean", default: false },
      browser: { type: "string" },
      interact: { type: "boolean", default: false },
      words: { type: "string" },
      model: { type: "string" },
      endpoint: { type: "string", default: "http://localhost:11434/v1" },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false }
    }
  });
}

// src/main.ts
process.exitCode = await main(process.argv.slice(2));
