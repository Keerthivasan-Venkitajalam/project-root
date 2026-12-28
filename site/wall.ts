// The live wall: the same engine as the command line, working on a frame in this page.

import { gather, review } from '../src/coordinator.ts';
import { PROBES } from '../src/page/index.ts';
import type { Win } from '../src/page/dom.ts';
import { list, overlay, tabs } from '../src/report/list.ts';
import { ORDER } from '../src/report/marks.ts';
import { NAMES, summary } from '../src/report/text.ts';
import { scale, wire } from '../src/report/wire.ts';
import { compare, type Kept, keep } from '../src/since.ts';
import { locked, openFrame, outside } from '../src/stage/frame.ts';
import type { Finding, ReviewerId } from '../src/types.ts';
import club1 from './examples/club-1.html';
import club2 from './examples/club-2.html';
import shop from './examples/shop.html';

declare const __VERSION__: string;
const WIDE = 1280;
const PAGES: Record<string, string> = { 'club-1': club1, 'club-2': club2, shop };
/** Which wall a page belongs on. Two versions of one page are compared with each other. */
const WALL: Record<string, string> = { 'club-1': 'club', 'club-2': 'club' };

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const [pinned, agreed, status, sheets, form] = [$('#pinned'), $('#agreed'), $('#status'), $('#tabs'), $<HTMLFormElement>('#yours')];
const kept = new Map<string, Kept>();
let turn = 0;

function show(html: string): Promise<HTMLIFrameElement> {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('scrolling', 'no');
  frame.inert = true;
  frame.title = 'The page on the wall';
  frame.style.width = `${WIDE}px`;
  frame.style.height = '900px';
  return new Promise((done) => {
    frame.onload = () => {
      const h = Math.min(8000, Math.max(300, frame.contentDocument?.documentElement.scrollHeight ?? 900));
      frame.style.height = `${h}px`;
      frame.dataset.h = String(h);
      fit();
      done(frame);
    };
    frame.srcdoc = locked(html);
    pinned.replaceChildren(frame);
    pinned.classList.remove('fresh');
    void pinned.offsetWidth;
    pinned.classList.add('fresh');
  });
}
function fit(): void {
  const frame = pinned.querySelector('iframe');
  if (!frame) return;
  const k = pinned.clientWidth / WIDE;
  frame.style.transform = `scale(${k})`;
  pinned.style.height = `${Number(frame.dataset.h ?? 900) * k}px`;
}

function draw(findings: Finding[], frame: HTMLIFrameElement, by?: ReviewerId): void {
  const h = Number(frame.dataset.h);
  const box = document.createElement('div');
  box.innerHTML = overlay({ findings }, WIDE, h);
  for (const sheet of Array.from(box.children) as HTMLElement[]) {
    if (by && sheet.dataset.sheet !== by) continue;
    sheet.classList.toggle('off', sheets.querySelector(`[data-sheet="${sheet.dataset.sheet}"]`)?.getAttribute('aria-pressed') === 'false');
    if (by) {
      sheet.classList.add('drawing-now');
      for (const t of sheet.querySelectorAll('.tag')) t.remove(); // numbers come with the list
      sheet.querySelectorAll<SVGElement>('.mark').forEach((m, i) => {
        m.style.setProperty('--n', String(i));
      });
    }
    pinned.querySelector(`.trace[data-sheet="${sheet.dataset.sheet}"]`)?.remove();
    pinned.append(sheet);
  }
}

/** New counts on the switches. A lifted sheet stays lifted, and the one in use stays in use. */
function setTabs(findings: Finding[]): void {
  const of = (by: string) => sheets.querySelector<HTMLElement>(`[data-sheet="${by}"]`);
  const off = ORDER.filter((by) => of(by)?.getAttribute('aria-pressed') === 'false');
  const had = sheets.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.sheet : undefined;
  sheets.innerHTML = tabs({ findings });
  for (const by of off) of(by)!.setAttribute('aria-pressed', 'false');
  if (had) of(had)?.focus();
}

async function look(html: string, wall: string): Promise<void> {
  const mine = ++turn;
  const still = () => mine === turn;
  delete document.body.dataset.done;
  agreed.innerHTML = '';
  setTabs([]);
  for (const b of sheets.querySelectorAll('b')) b.textContent = '';
  status.textContent = 'Four reviewers are measuring.';
  const frame = await show(html);
  const stage = await openFrame(document, html);
  try {
    const done: string[] = [];
    const r = await review(stage, {
      version: __VERSION__,
      on: ({ kind, by, pins }) => {
        if (!still()) return;
        if (kind === 'answers') status.textContent = 'They check each other.';
        if (kind !== 'done' || !by) return;
        done.push(NAMES[by]);
        status.textContent = `${done.join(', ')} ${done.length === 1 ? 'is' : 'are'} done.`;
        const mine = gather(pins.filter((p) => p.by === by));
        const win = frame.contentWindow as Win;
        for (const f of mine) {
          const rects = PROBES.where(
            win,
            f.places.map((p) => p.selector),
          );
          f.places = f.places.map((p, i) => ({ ...p, rect: rects[i] ?? { x: 0, y: 0, w: 0, h: 0 } }));
        }
        draw(mine, frame, by);
      },
    });
    if (!still()) return;
    const left = outside(html);
    if (left)
      r.unjudged.push({
        by: 'aesthetic',
        what: `${left} ${left === 1 ? 'file' : 'files'} from elsewhere`,
        why: 'Pictures, styles and scripts from other addresses are not fetched here. Paste the styles into the page, or use the command line.',
      });
    const before = kept.get(wall);
    if (before) r.since = compare(before, r.findings);
    kept.set(wall, keep(wall, r));
    draw(r.findings, frame);
    setTabs(r.findings);
    agreed.innerHTML = list(r);
    status.textContent = r.findings.length ? `${summary(r)}.` : 'Nothing to put on the list.';
    document.body.dataset.done = wall;
  } catch (e) {
    if (still()) status.textContent = `The review stopped: ${(e as Error).message}`;
  } finally {
    await stage.close();
  }
}

const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.pick button'));
for (const b of buttons)
  b.addEventListener('click', () => {
    const which = b.dataset.page!;
    for (const x of buttons) x.setAttribute('aria-pressed', String(x === b));
    form.hidden = which !== 'yours';
    $('[data-page="yours"]').setAttribute('aria-expanded', String(!form.hidden));
    if (form.hidden) void look(PAGES[which]!, WALL[which] ?? which);
    else $('#html').focus();
  });
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const html = $<HTMLTextAreaElement>('#html').value.trim();
  if (html) void look(html, 'yours');
  else status.textContent = 'Paste the HTML of a page first.';
});

wire($('.studio'));
scale(pinned, WIDE);
new ResizeObserver(fit).observe(pinned);
void look(club1, 'club');
