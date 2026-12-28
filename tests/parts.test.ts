// The parts that need no browser: colours, pictures, the board, merging, memory, words.

import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Board } from '../src/board.ts';
import { contrast, deltaE, hex, lab, over, parseColour, ratio, type Rgb, seenWith } from '../src/colour.ts';
import { drawn } from '../src/contrast.ts';
import { gather, idOf, rank } from '../src/coordinator.ts';
import { target } from '../src/crit.ts';
import { remember } from '../src/memory.ts';
import { guess } from '../src/page/language.ts';
import { readPng, writePng } from '../src/png.ts';
import { text } from '../src/report/text.ts';
import { suggest } from '../src/reviewers/shared.ts';
import { RULE_IDS, RULES } from '../src/rules.ts';
import { turnstile } from '../src/stage/types.ts';
import type { Finding, Raw, Review } from '../src/types.ts';
import { sift, withWords } from '../src/words.ts';

const raw = (rule: string, selector: string, more: Partial<Raw> = {}): Raw => ({
  rule,
  place: { selector, html: '<p>', text: selector, rect: { x: 0, y: 0, w: 1, h: 1 } },
  measured: '3 px',
  limit: '4 px',
  fix: 'Make it 4 px.',
  group: 'g',
  ...more,
});
const review = (findings: Finding[], more: Partial<Review> = {}): Review => ({
  tool: 'critwall',
  version: 't',
  page: 'https://example.org/a#b',
  title: 'A',
  when: '2026-12-28T00:00:00.000Z',
  how: 'browser',
  took: 1200,
  findings,
  objected: [],
  unjudged: [],
  looked: { aesthetic: [], flow: [], accessibility: [], persona: [] },
  ...more,
});

describe('colour', () => {
  it('reads computed colours', () => {
    expect(parseColour('rgb(1, 2, 3)')).toEqual([1, 2, 3, 1]);
    expect(parseColour('rgba(1, 2, 3, 0.5)')).toEqual([1, 2, 3, 0.5]);
    expect(parseColour('color(srgb 1 0.5 0 / 0.2)')).toEqual([255, 127.5, 0, 0.2]);
    expect(parseColour('transparent')).toEqual([0, 0, 0, 0]);
    expect(parseColour('oklch(0.5 0.1 20)')).toBeNull();
    expect(parseColour('color(display-p3 1 0 0)')).toBeNull();
  });
  it('gives the contrast WCAG gives', () => {
    expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
    expect(ratio(contrast([0x76, 0x76, 0x76], [255, 255, 255]))).toBe(4.54);
    expect(ratio(contrast([0x77, 0x77, 0x77], [255, 255, 255]))).toBe(4.47);
  });
  it('gives the CIEDE2000 differences of Sharma, Wu and Dalal', () => {
    const pairs: [Rgb, Rgb, number][] = [
      [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
      [[50, 2.5, 0], [50, 0, -2.5], 4.3065],
      [[50, 2.5, 0], [73, 25, -18], 27.1492],
      [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
      [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
      [[50, -0.001, 2.49], [50, 0.0011, -2.49], 4.7461],
    ];
    for (const [a, b, want] of pairs) expect(deltaE(a, b)).toBeCloseTo(want, 4);
  });
  it('makes red and green alike for someone who cannot tell them apart', () => {
    const [r, g]: [Rgb, Rgb] = [
      [200, 80, 40],
      [120, 130, 40],
    ];
    const d = (a: Rgb, b: Rgb) => deltaE(lab(a), lab(b));
    expect(d(seenWith('deuteranopia', r), seenWith('deuteranopia', g))).toBeLessThan(d(r, g) / 2);
    expect(hex(seenWith('protanopia', [255, 255, 255]))).toBe('#ffffff');
  });
  it('works out see-through text inside a see-through box', () => {
    // Black text on a white box, the whole at half strength over a grey page.
    const page: Rgb = [100, 100, 100];
    const box = over([255, 255, 255, 0.5], page);
    expect(drawn({ colour: [0, 0, 0], alpha: 0.5, opacity: 0.5, groupFill: [255, 255, 255] }, box)).toEqual([50, 50, 50]);
    expect(drawn({ colour: [0, 0, 0], alpha: 0.5, opacity: 0.5, groupFill: null }, page)).toEqual([50, 50, 50]);
  });
  it('suggests a shade that passes, and says so when none does', () => {
    const fix = suggest([153, 153, 153], [255, 255, 255], 4.5);
    const c = parseColour(`rgb(${[1, 3, 5].map((i) => Number.parseInt(fix.slice(i, i + 2), 16)).join(', ')})`)!;
    expect(contrast([c[0], c[1], c[2]], [255, 255, 255])).toBeGreaterThanOrEqual(4.5);
    expect(suggest([128, 128, 128], [118, 118, 118], 7)).toMatch(/no shade/);
  });
});

it('writes a picture and reads the same pixels back', () => {
  const data = new Uint8Array(5 * 3 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256));
  expect(readPng(writePng({ w: 5, h: 3, data }))).toEqual({ w: 5, h: 3, data });
  expect(() =>
    readPng(
      Buffer.concat([Buffer.alloc(8), Buffer.from([0, 0, 0, 13]), Buffer.from('IHDR'), Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 16, 2, 0, 0, 0]), Buffer.alloc(4)]),
    ),
  ).toThrow(/8 bit/);
});

it('knows six languages and some scripts, and stays quiet about short text', () => {
  expect(guess('The boats are in the shed and you can borrow one of them with an oar.')?.codes[0]).toBe('en');
  expect(guess('Die Boote sind im Schuppen und Sie können sich mit einem Ruder eines davon leihen.')?.codes[0]).toBe('de');
  expect(guess('Los botes están en el cobertizo y usted puede pedir uno de los que están con su remo.')?.codes[0]).toBe('es');
  expect(guess('Лодки в сарае')?.codes).toContain('ru');
  expect(guess('Read more')).toBeNull();
});

describe('the coordinator', () => {
  it('makes one finding of the same fault in several places', () => {
    const [f, ...rest] = gather([
      { by: 'accessibility', raw: raw('contrast', 'a') },
      { by: 'accessibility', raw: raw('contrast', 'b', { measured: '2 px', weight: 'stops' }) },
      { by: 'persona', raw: raw('contrast', 'a') },
    ]);
    expect(rest).toEqual([]);
    expect(f!.places.map((p) => [p.selector, p.value])).toEqual([
      ['a', undefined],
      ['b', '2 px'],
    ]);
    expect(f!.by).toEqual(['accessibility', 'persona']);
    expect(f!.weight).toBe('stops');
  });
  it('merges two rules that name one fault on one element', () => {
    const list = gather([
      { by: 'flow', raw: raw('field-label', '#x') },
      { by: 'flow', raw: raw('field-label', '#y') },
      { by: 'accessibility', raw: raw('field-name', '#x') },
    ]);
    expect(list.map((f) => [f.rule, f.by, f.places.length])).toEqual([
      ['field-label', ['flow'], 1],
      ['field-name', ['accessibility', 'flow'], 1],
    ]);
  });
  it('puts whoever is stopped first, then the quick fixes', () => {
    const list = rank(
      gather([
        { by: 'aesthetic', raw: raw('type-near', 'a') },
        { by: 'persona', raw: raw('keyboard-trap', 'b') },
        { by: 'persona', raw: raw('sideways-scroll', 'c') },
        { by: 'accessibility', raw: raw('field-name', 'd') },
        { by: 'accessibility', raw: raw('lang-missing', 'e') },
      ]),
    );
    expect(list.map((f) => f.rule)).toEqual(['field-name', 'keyboard-trap', 'lang-missing', 'sideways-scroll', 'type-near']);
  });
  it('refuses a rule that is not in the list', () => {
    expect(() => gather([{ by: 'flow', raw: raw('made-up', 'a') }])).toThrow(/made-up/);
  });
  it('keeps the name of a finding', () => expect(idOf('contrast', '#999999 4.5')).toBe(idOf('contrast', '#999999 4.5')));
});

it('every check names its source, and says when the limit is ours', () => {
  for (const id of RULE_IDS) expect(RULES[id].source, id).toMatch(/^(WCAG 2\.2, \d|Our own limit|The HTML standard)/);
});

it('the board hands a fact to whoever waits for it', async () => {
  const b = new Board();
  const waiting = b.ask('main');
  b.tell('main', { selector: 'a', words: 'Join' });
  expect(await waiting).toEqual({ selector: 'a', words: 'Join' });
});

it('the turnstile lets one through at a time, also after an error', async () => {
  const pass = turnstile();
  const log: string[] = [];
  const slow = pass(async () => {
    await new Promise((r) => setTimeout(r, 20));
    log.push('one');
    throw new Error('no');
  });
  const next = pass(async () => void log.push('two'));
  await expect(slow).rejects.toThrow('no');
  await next;
  expect(log).toEqual(['one', 'two']);
});

describe('the memory', () => {
  it('says what is fixed, new and still there', () => {
    const dir = mkdtempSync(join(tmpdir(), 'critwall-'));
    try {
      const [a, b, c] = gather([
        { by: 'flow', raw: raw('link-dead', 'a', { group: 'a' }) },
        { by: 'flow', raw: raw('link-dead', 'b', { group: 'b' }) },
        { by: 'flow', raw: raw('link-dead', 'c', { group: 'c' }) },
      ]);
      const two = { ...b!, places: [b!.places[0]!, b!.places[0]!] };
      expect(remember(review([a!, two]), dir)).toBeUndefined();
      const since = remember(review([b!, c!], { page: 'https://example.org/a' }), dir)!;
      expect(since.fixed.map((f) => f.id)).toEqual([a!.id]);
      expect(since.fresh).toEqual([c!.id]);
      expect(since.still).toEqual([{ id: b!.id, was: 2, now: 1 }]);
      const said = text(review([b!, c!], { since }));
      expect(said).toContain('1 fixed, 1 new, 1 still there');
      expect(said).toContain('2 places last time, 1 now');
      // A file that is not ours is replaced, not trusted.
      const file = join(dir, readdirSync(dir)[0]!);
      writeFileSync(file, '{"page":3');
      expect(remember(review([b!]), dir)).toBeUndefined();
      expect(JSON.parse(readFileSync(file, 'utf8')).findings).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('words from a model', () => {
  const [a, b, c] = gather([
    { by: 'flow', raw: raw('link-dead', 'a', { group: 'a' }) },
    { by: 'flow', raw: raw('link-dead', 'b', { group: 'b' }) },
    { by: 'persona', raw: raw('keyboard-trap', 'c') },
  ]);
  const list = [c!, a!, b!];
  const answer = JSON.stringify({
    notes: [
      { id: b!.id, text: 'Give this link an address, because 3 px is under 4 px.' },
      { id: 'contrast-00000', text: 'The hero image feels dated.' },
      { text: 'Consider a bolder brand colour.' },
      { id: a!.id, text: 'Raising this lifts sales by 35%.' },
      { id: c!.id, text: 'Let the Tab key leave this field.' },
      { id: c!.id, text: 'Said twice.' },
    ],
  });
  it('drops every sentence that does not point at a finding, or brings a number of its own', () => {
    const { notes, dropped } = sift(answer, list);
    expect([...notes.keys()]).toEqual([b!.id, c!.id]);
    expect(dropped).toEqual(['The hero image feels dated.', 'Consider a bolder brand colour.', 'Raising this lifts sales by 35%.', 'Said twice.']);
  });
  it('drops an answer that is not a list at all', () => {
    expect(sift('Great page! I would make the logo bigger.', list).notes.size).toBe(0);
    expect(sift('{"notes":"make the logo bigger"}', list).dropped).toHaveLength(1);
    expect(sift('', list).dropped).toEqual([]);
  });
  it('asks an OpenAI-compatible address, and cannot add a finding or lift a small one over a big one', async () => {
    const asked: unknown[] = [];
    const server = createServer((q, s) => {
      let body = '';
      q.on('data', (d) => {
        body += d;
      });
      q.on('end', () => {
        asked.push(q.url, JSON.parse(body).model);
        s.setHeader('content-type', 'application/json');
        s.end(JSON.stringify({ choices: [{ message: { content: `Here you go: ${answer}` } }] }));
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`;
    try {
      const r = await withWords(review(list), { model: 'tiny', endpoint });
      expect(asked).toEqual(['/v1/chat/completions', 'tiny']);
      expect(r.findings.map((f) => f.id)).toEqual([c!.id, b!.id, a!.id]);
      expect(r.findings[2]!.note).toBeUndefined();
      expect(r.words).toMatchObject({ kept: 2 });
      expect(text(r)).toContain('4 did not point at a finding and were dropped');
      expect(await withWords(review([]), { model: 'tiny', endpoint: 'http://127.0.0.1:1' })).toMatchObject({ findings: [] });
    } finally {
      server.close();
    }
  });
});

it('takes addresses, files and HTML, and nothing else', () => {
  expect(target('<p>Hi</p>')).toEqual({ html: '<p>Hi</p>' });
  expect(target('https://example.org/a')).toEqual({ url: 'https://example.org/a' });
  expect(target('example.org/a.html')).toEqual({ url: 'https://example.org/a.html' });
  expect(target('localhost:3000/x')).toEqual({ url: 'http://localhost:3000/x' });
  expect((target('package.json') as { url: string }).url).toMatch(/^file:\/\/\/.*package\.json$/);
  expect(() => target('javascript:alert(1)')).toThrow(/Only http/);
  expect(() => target('missing.html')).toThrow(/no file/);
});
