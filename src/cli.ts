// critwall <page>: the command line.

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CLIENTS, type Client, connect } from './connect.ts';
import { crit, VERSION } from './crit.ts';
import { page as htmlReport } from './report/html.ts';
import { colours, plain, text } from './report/text.ts';
import { RULE_IDS, RULES } from './rules.ts';
import type { ReviewerId, Weight } from './types.ts';
import { withWords } from './words.ts';

const HELP = `critwall ${VERSION}
Four reviewers look at one web page in the browser you have, check each other, and agree on one list.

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

const TEAM = ['aesthetic', 'flow', 'accessibility', 'persona'];

export async function main(
  argv: string[],
  out: (s: string) => void = (s) => void process.stdout.write(`${s}\n`),
  err: (s: string) => void = (s) => void process.stderr.write(`${s}\n`),
): Promise<number> {
  // --json takes a file only when one follows it.
  const args = argv.map((a, i) =>
    a === '--json' && (argv[i + 1] === undefined || argv[i + 1]!.startsWith('-') || !/\.json$/i.test(argv[i + 1]!)) ? '--json=-' : a,
  );
  let v: ReturnType<typeof read>;
  try {
    v = read(args);
  } catch (e) {
    err(`${(e as Error).message}\nTry critwall --help`);
    return 2;
  }
  const { values: o, positionals: p } = v;
  if (o.version) {
    out(VERSION);
    return 0;
  }
  if (o.help || !p.length) {
    out(HELP);
    return p.length || o.help ? 0 : 2;
  }
  if (p[0] === 'checks') {
    for (const id of RULE_IDS) out(`${id.padEnd(20)} ${RULES[id].by.padEnd(14)} ${RULES[id].title}. ${RULES[id].source}`);
    return 0;
  }
  if (p[0] === 'connect') {
    const who = (p[1] ?? '') as Client;
    if (!CLIENTS.includes(who) || p.length > 2) {
      err(`Which agent? critwall connect <${CLIENTS.join('|')}>`);
      return 2;
    }
    out(connect(who, resolve(process.argv[1] ?? 'critwall')));
    return 0;
  }
  if (p[0] === 'mcp') {
    const { serve } = await import('./mcp.ts');
    await serve();
    return 0;
  }
  const only = o.only?.split(',').map((s) => s.trim());
  const wrong = only?.find((x) => !TEAM.includes(x)) ?? (['stops', 'slows', 'look', 'never'].includes(o['fail-on']) ? undefined : o['fail-on']);
  if (wrong !== undefined || p.length > 1) {
    err(wrong === undefined ? 'One page at a time.' : `“${wrong}” is not one of the choices. Try critwall --help`);
    return 2;
  }
  try {
    let r = await crit({
      page: p[0]!,
      memory: o['no-memory'] ? null : o.memory,
      shot: Boolean(o.html),
      ...(only ? { only: only as ReviewerId[] } : {}),
      ...(o.interact ? { interact: true } : {}),
      ...(o.model ? { model: { name: o.model, endpoint: o.endpoint } } : {}),
      ...(o.browser ? { channel: o.browser } : {}),
    });
    if (o.words) {
      try {
        r = await withWords(r, { model: o.words, endpoint: o.endpoint });
      } catch (e) {
        err(`No words from ${o.words}: ${(e as Error).message}. The findings below are as measured.`);
      }
    }
    if (o.html) writeFileSync(o.html, await htmlReport(r));
    const slim = JSON.stringify(
      { ...r, shot: undefined, findings: r.findings.map(({ picture: _, ...f }) => f), objected: r.objected.map(({ picture: _, ...f }) => f) },
      null,
      2,
    );
    if (o.json === '-') out(slim);
    else {
      if (o.json) writeFileSync(o.json, `${slim}\n`);
      out(text(r, process.stdout.isTTY && !process.env.NO_COLOR ? colours : plain));
      if (o.html) out(`Report: ${o.html}`);
    }
    const broke = r.unjudged.filter((u) => u.broke);
    for (const u of broke) err(`The review is not complete. ${u.what}: ${u.why}`);
    if (broke.length) return 2;
    const order: Weight[] = ['stops', 'slows', 'look'];
    const bar = order.indexOf(o['fail-on'] as Weight);
    return r.findings.some((f) => order.indexOf(f.weight) <= bar) ? 1 : 0;
  } catch (e) {
    err((e as Error).message);
    return 2;
  }
}

function read(args: string[]) {
  return parseArgs({
    args,
    allowPositionals: true,
    options: {
      html: { type: 'string' },
      json: { type: 'string' },
      only: { type: 'string' },
      'fail-on': { type: 'string', default: 'stops' },
      memory: { type: 'string', default: '.critwall' },
      'no-memory': { type: 'boolean', default: false },
      browser: { type: 'string' },
      interact: { type: 'boolean', default: false },
      words: { type: 'string' },
      model: { type: 'string' },
      endpoint: { type: 'string', default: 'http://localhost:11434/v1' },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });
}
