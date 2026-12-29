// The whole review in a real browser: how the reviewers answer each other, what the tool never does, and its three doors.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { main } from '../src/cli.ts';
import { parseColour } from '../src/colour.ts';
import { review } from '../src/coordinator.ts';
import { crit } from '../src/crit.ts';
import { build } from '../src/mcp.ts';
import { draw } from '../src/png.ts';
import { page } from '../src/report/html.ts';
import { openStage } from '../src/stage/browser.ts';
import type { Review } from '../src/types.ts';
import { browser, quit } from './browser.ts';
import { sheet } from './fixtures.ts';

const dir = mkdtempSync(join(tmpdir(), 'critwall-'));
let server: Server;
let base = '';
const asked: string[] = [];

beforeAll(async () => {
  server = createServer((q, s) => {
    asked.push(`${q.method} ${q.url}`);
    s.setHeader('content-type', 'text/html');
    if (q.url === '/gone') s.statusCode = 404;
    if (q.url === '/start') return s.end('<!doctype html><title>Wait</title><script>setTimeout(() => { location.href = "/join" }, 300)</script>');
    if (q.url === '/lost') return s.end('<!doctype html><title>Wait</title><script>setTimeout(() => { location.href = "/gone" }, 300)</script>');
    s.end(
      sheet(`<main><h1>Join</h1><p><a href="/join" onfocus="fetch('/spy',{method:'POST',body:'x'});navigator.sendBeacon&&navigator.sendBeacon('/beacon','x')">Join today</a></p>
        <form action="/send" method="post"><label for="b">Boat</label><input id="b" name="b" onfocus="this.form.submit()"><button class="btn" onfocus="location.href='/elsewhere'">Send</button></form></main>`),
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
  await quit();
});

async function look(html: string, more = {}): Promise<Review> {
  const stage = await openStage(await browser(), { html });
  try {
    return await review(stage, { version: 'test', draw, ...more });
  } finally {
    await stage.close();
  }
}

describe('a page that does not mean well', () => {
  const ESC = '\u001b';
  const hostile = sheet(`<main><h1>Hi ${ESC}]0;owned\u0007${ESC}[2J \u202etxet</h1>
    <p style="color:#bbb;background:#fff" id='"><script>1</script>'>&lt;img src=x onerror=alert(1)&gt; ${ESC}[31mgrey</p></main>`);

  it('cannot steer a terminal', async () => {
    const r = await look(hostile);
    expect(r.findings.length).toBeGreaterThan(0);
    // JSON writes control characters as \\u001b, so a cleaned review has none of those, and none of the marks that turn text around.
    expect(JSON.stringify(r)).not.toMatch(/\\u00[01]|\\u007f|\\[bf]|[\u202a-\u202e\u2066-\u2069]/);
    expect(JSON.stringify(r)).toContain('grey');
  });

  it('cannot put a tag or a script into the report', async () => {
    const html = await page(await look(hostile));
    expect(html).not.toMatch(/<img src=x|<script>1/);
    const p = await (await browser()).newPage();
    const broken: string[] = [];
    p.on('console', (m) => m.type() === 'error' && broken.push(m.text()));
    await p.setContent(html);
    // The report's own script is allowed by its policy, and nothing else is.
    expect(broken).toEqual([]);
    await p.evaluate(() => {
      const s = document.createElement('script');
      s.textContent = 'window.ran = true';
      document.body.append(s);
    });
    expect(await p.evaluate(() => 'ran' in window)).toBe(false);
    await p.close();
  });

  it('is followed when it sends you on, and named when it leads nowhere', async () => {
    const r = await crit({ page: `${base}/start`, memory: null, browser: await browser() });
    expect(r.page).toBe(`${base}/join`);
    await expect(crit({ page: `${base}/lost`, memory: null, browser: await browser() })).rejects.toThrow('/gone answered 404');
  });
});

describe('colours', () => {
  it('are read the way the browser paints them, in every form it gives them', async () => {
    const p = await (await browser()).newPage();
    const forms = [
      'oklch(0.55 0.12 250)',
      'oklch(0.7 0.05 30 / 0.5)',
      'oklab(0.4 0.05 -0.08)',
      'lab(60 20 -30)',
      'lch(45 30 140)',
      'color(display-p3 0.5 0.4 0.3)',
      'color(srgb 0.2 0.4 0.6)',
      'color(srgb-linear 0.2 0.4 0.6)',
      '#0a5c36',
    ];
    const seen = await p.evaluate((all) => {
      const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
      return all.map((f) => {
        document.body.style.color = f;
        x.clearRect(0, 0, 1, 1);
        x.fillStyle = f.replace(/ \/ 0\.5/, '');
        x.fillRect(0, 0, 1, 1);
        return { css: getComputedStyle(document.body).color, painted: Array.from(x.getImageData(0, 0, 1, 1).data.slice(0, 3)) };
      });
    }, forms);
    await p.close();
    for (const { css, painted } of seen) {
      const read = parseColour(css)!;
      expect(read, css).not.toBeNull();
      for (const i of [0, 1, 2]) expect(Math.abs(read[i]! - painted[i]!), `${css} painted as ${painted}`).toBeLessThanOrEqual(1.5);
    }
    expect(parseColour(seen[1]!.css)![3]).toBe(0.5);
  });
});

describe('one fault in many places', () => {
  it('is one finding', async () => {
    const dots = Array.from(
      { length: 12 },
      () => '<span class="dot" style="cursor:pointer;display:inline-block;width:30px;height:30px;background:#000"></span>',
    ).join('');
    const r = await look(
      sheet(
        `${dots}<script>document.addEventListener('DOMContentLoaded',()=>{for(const d of document.querySelectorAll('.dot'))d.addEventListener('click',()=>{})})</script>`,
      ),
    );
    const found = r.findings.filter((f) => f.rule === 'mouse-only');
    expect(found.map((f) => f.places.length)).toEqual([12]);
  });
});

describe('what is still fading in', () => {
  it('is measured when it has arrived, also when it only comes on the way down', async () => {
    const words =
      '<div class="see-through"><p class="late">Pay by Friday</p></div><div style="height:2600px"></div><div class="see-through"><p id="far">Or ring the club</p></div>';
    const r = await look(
      sheet(`<style>
        .see-through { background: rgba(25, 25, 25, 0.96); background-image: linear-gradient(#0000, #0001) }
        p { color: #999 }
        .late { animation: come 2.2s }
        #far { opacity: 0.35; transition: opacity 0.9s }
        #far.here { opacity: 1 }
        @keyframes come { from { opacity: 0.2 } }
      </style><script>
        addEventListener('DOMContentLoaded', () => new IntersectionObserver((s) => s[0].isIntersecting && far.classList.add('here')).observe(far))
      </script>${words}`),
    );
    expect(r.findings.filter((f) => f.rule === 'contrast').map((f) => f.measured)).toEqual([]);
  });
});

describe('the reviewers answer each other', () => {
  it('one measures in the stylesheet, another in the pixels, and they agree', async () => {
    const r = await look(sheet('<p style="color:#999">Pay by Friday</p>'));
    const f = r.findings.find((x) => x.rule === 'contrast')!;
    expect(f.by).toEqual(['accessibility', 'persona']);
    expect(f.opinions).toEqual([{ by: 'persona', verdict: 'confirms', how: 'read the pixels behind the words', measured: '2.84:1' }]);
    expect(f.measured).toMatch(/^2\.84:1, #999999 on #ffffff/);
    expect(f.fix).toMatch(/^#[0-9a-f]{6} on the same background gives 4\.\d+:1/);
    expect(f.picture).toMatch(/^data:image\/png;base64,/);
  });
  it('a contradicted finding is shown, and not counted', async () => {
    const r = await look(
      sheet(
        '<div style="position:relative;height:80px;margin-top:900px"><div style="position:absolute;inset:0;background:#123"></div><p style="position:relative;color:#fff">Pay by Friday</p></div>',
      ),
    );
    expect(r.findings.map((f) => f.rule)).not.toContain('contrast');
    expect(r.objected.map((f) => [f.rule, f.opinions[0]!.by, f.opinions[0]!.verdict])).toContainEqual(['contrast', 'persona', 'objects']);
  });
  it('a dead link with a click handler is not dead', async () => {
    const r = await look(sheet('<p><a href="#" id="a">Prices</a></p><script>document.getElementById("a").addEventListener("click",()=>{})</script>'));
    expect(r.findings.map((f) => f.rule)).not.toContain('link-dead');
    expect(r.objected.map((f) => f.rule)).toContain('link-dead');
  });
  it('a click handler added by a script is found by asking the browser', async () => {
    const r = await look(
      sheet(
        '<div id="a" style="cursor:pointer">Join</div><p style="cursor:pointer">Not a control</p><script>document.getElementById("a").addEventListener("click",()=>{})</script>',
      ),
    );
    expect(r.findings.filter((f) => f.rule === 'mouse-only').flatMap((f) => f.places.map((p) => p.selector))).toEqual(['#a']);
  });
  it('a small link is fine when a larger one goes to the same place', async () => {
    const small = (href: string) => `<a href="${href}" style="display:inline-block;width:16px;height:16px;overflow:hidden">+</a>`;
    const r = await look(sheet(`<p>${small('/a')}${small('/a')}</p><p><a class="btn" href="/a">Join</a></p>`));
    expect(r.objected.map((f) => f.rule)).toContain('target-small');
  });
  it('presses Tab as often as it says', async () => {
    const r = await look(sheet('<a href="/a">One</a> <a href="/b">Two</a> <a class="btn" href="/c">Join today</a>'));
    expect(r.looked.persona).toContain('3 real presses of Tab, all the way round');
    expect(r.looked.persona).toContain('“Join today” after 3 presses');
  });
  it('sees into an open shadow root', async () => {
    const r = await look(
      sheet(
        '<div id="h"></div><script>document.getElementById("h").attachShadow({mode:"open"}).innerHTML=\'<button style="width:40px;height:40px"></button>\'</script>',
      ),
    );
    expect(r.findings.find((f) => f.rule === 'control-name')!.places[0]!.selector).toBe('#h >> button');
  });
  it('one reviewer alone gives no second opinion', async () => {
    const r = await look(sheet('<p style="color:#999">Pay by Friday</p>'), { only: ['accessibility'] });
    expect(r.findings.find((x) => x.rule === 'contrast')).toMatchObject({ by: ['accessibility'], opinions: [] });
    expect(r.looked.persona).toEqual([]);
  });
});

describe('what it never does', () => {
  it('loads the page once, sends nothing, and stays where it is', async () => {
    asked.length = 0;
    const r = await crit({ page: `${base}/form`, memory: null, browser: await browser() });
    expect(asked.filter((x) => x !== 'GET /favicon.ico')).toEqual(['GET /form']);
    expect(r.page).toBe(`${base}/form`);
    expect(r.looked.persona.some((x) => /^3 real presses/.test(x))).toBe(true);
  });
  it('does not review an error page', async () => {
    await expect(crit({ page: `${base}/gone`, memory: null, browser: await browser() })).rejects.toThrow('answered 404');
  });
});

describe('the command line', () => {
  const run = async (...args: string[]) => {
    const out: string[] = [];
    const err: string[] = [];
    const code = await main(
      args,
      (s) => out.push(s),
      (s) => err.push(s),
    );
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  it('reviews a file, remembers it, and says what changed', async () => {
    const file = join(dir, 'club.html');
    const memory = join(dir, 'memory');
    writeFileSync(file, sheet('<button class="btn"></button><p style="color:#999">Pay by Friday</p>'));
    const first = await run(file, '--memory', memory, '--html', join(dir, 'r.html'), '--json', join(dir, 'r.json'));
    expect(first.code).toBe(1);
    expect(first.out).toContain('A control with no name');
    expect(first.out).toContain('confirmed Persona asked the browser');
    expect(first.out).toContain('Nobody here could judge');
    expect(readFileSync(join(dir, 'r.html'), 'utf8')).toContain('A control with no name');
    expect(JSON.parse(readFileSync(join(dir, 'r.json'), 'utf8')).findings.length).toBeGreaterThan(1);
    writeFileSync(file, sheet('<button class="btn">Pay</button><p style="color:#949494">Pay by Friday</p>'));
    const second = await run(file, '--memory', memory);
    expect(second.out).toMatch(/Since .*: 2 fixed, 1 new, 0 still there/);
    expect(second.code).toBe(0);
    expect((await run(file, '--no-memory', '--fail-on', 'slows', '--only', 'accessibility', '--json')).code).toBe(1);
  });
  it('explains itself', async () => {
    expect((await run('--help')).out).toContain('--interact');
    expect(await run()).toMatchObject({ code: 2 });
    expect(await run('--version')).toMatchObject({ code: 0, out: 'dev' });
    expect((await run('checks')).out.split('\n').length).toBeGreaterThan(50);
    expect(await run('x.html', '--only', 'taste')).toMatchObject({ code: 2, err: expect.stringContaining('taste') });
    expect(await run('a.org', 'b.org')).toMatchObject({ code: 2 });
    expect(await run('--colour')).toMatchObject({ code: 2 });
    expect(await run(join(dir, 'missing.html'))).toMatchObject({ code: 2, err: expect.stringContaining('no file') });
  });
  it('goes on without a model that does not answer', async () => {
    const file = join(dir, 'words.html');
    writeFileSync(file, sheet('<button class="btn"></button>'));
    const r = await run(file, '--no-memory', '--words', 'none', '--endpoint', 'http://127.0.0.1:9/v1');
    expect(r.err).toContain('No words from none');
    expect(r.out).toContain('A control with no name');
  });
});

describe('the MCP server', () => {
  const talk = async (client: Client) => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['list_checks', 'review_page', 'show_finding']);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
    return client.callTool({ name: 'review_page', arguments: { page: sheet('<button class="btn"></button>') } }) as Promise<{
      content: { type: string; text: string }[];
      structuredContent: { findings: { id: string; rule: string }[] };
    }>;
  };
  it('reviews a page, shows a finding with its picture, and explains errors', async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const server = build(join(dir, 'mcp'));
    const client = new Client({ name: 'test', version: '1' });
    await Promise.all([server.connect(a), client.connect(b)]);
    expect(await client.callTool({ name: 'show_finding', arguments: { id: 'x' } })).toMatchObject({ isError: true });
    const r = await talk(client);
    const f = r.structuredContent.findings.find((x) => x.rule === 'control-name')!;
    expect(r.content[0]!.text).toContain(f.id);
    const one = (await client.callTool({ name: 'show_finding', arguments: { id: f.id } })) as { content: { type: string }[] };
    expect(one.content.map((c) => c.type)).toEqual(['text', 'image']);
    expect(await client.callTool({ name: 'show_finding', arguments: { id: 'x' } })).toMatchObject({ isError: true });
    expect(await client.callTool({ name: 'review_page', arguments: { page: 'javascript:1' } })).toMatchObject({ isError: true });
    expect(((await client.callTool({ name: 'list_checks', arguments: {} })) as { content: { text: string }[] }).content[0]!.text).toContain('keyboard-trap');
    await client.close();
  });
  it.skipIf(!existsSync('dist/cli.mjs'))('works from the built file, over stdin and stdout, as a coding agent starts it', async () => {
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ['dist/cli.mjs', 'mcp'] }));
    const r = await talk(client);
    expect(r.structuredContent.findings.map((f) => f.rule)).toContain('control-name');
    await client.close();
  });
  it.skipIf(!existsSync('dist/cli.mjs'))('the built command knows its version', () => {
    const r = spawnSync(process.execPath, ['dist/cli.mjs', '--version'], { encoding: 'utf8' });
    expect(r.stdout.trim()).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version);
  });
});
