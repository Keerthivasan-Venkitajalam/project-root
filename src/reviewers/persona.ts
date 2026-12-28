// Not a made-up person: what happens when the page is used without a mouse, zoomed in, with one thumb,
// with wider spacing, without red and green, and by someone who asked for less motion.

import { ratio } from '../colour.ts';
import { needs, readClose, readContrast, type Reading, unreadable } from '../contrast.ts';
import type { Stop, TextFact } from '../page/use.ts';
import { type Held, PHONE, type Pixels, type Stage, ZOOMED } from '../stage/types.ts';
import type { Raw } from '../types.ts';
import { open } from './open.ts';
import { type Answer, lowContrast, once, type Reviewer } from './shared.ts';

const MOST = 200;
const PICTURED = 60;
const TYPED = /^<(textarea|input(?![^>]*type="(checkbox|radio|button|submit|reset|image|range|color|file)"))/;

interface Walk {
  stops: Stop[];
  raws: Raw[];
  /** Tab came round, so what it never reached is known. */
  whole: boolean;
}
/** How many pixels are clearly different. */
export function changed(a: Pixels, b: Pixels): number {
  if (a.w !== b.w || a.h !== b.h) return Number.POSITIVE_INFINITY;
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if (Math.max(Math.abs(a.data[i]! - b.data[i]!), Math.abs(a.data[i + 1]! - b.data[i + 1]!), Math.abs(a.data[i + 2]! - b.data[i + 2]!)) > 24) n++;
  return n;
}

async function press(p: Required<Pick<Held, 'press' | 'view' | 'tried'>> & Held): Promise<Walk> {
  const out: Walk = { stops: [], raws: [], whole: false };
  const due = await p.probe('tabstops');
  await p.probe('start');
  await p.tried();
  let before: Stop | null = null;
  let same = 0;
  let empty = 0;
  for (let i = 0; i < MOST; i++) {
    await p.press('Tab');
    const s = await p.probe('stop');
    const did = await p.tried();
    const cause = before ?? s;
    if (did.length && cause)
      out.raws.push({
        rule: 'focus-acts',
        place: cause.place,
        measured: `Tab ${before && s ? `from “${before.place.text.slice(0, 30)}” to “${s.place.text.slice(0, 30)}”` : 'here'} ${[...new Set(did)].join(' and ')}`,
        limit: 'nothing, until the person asks',
        fix: 'Act on click or Enter, not on focus or keydown.',
        group: 'page',
      });
    before = s;
    if (!s) {
      if (out.stops.length || ++empty > 2) {
        out.whole = true;
        break;
      }
      continue;
    }
    const last = out.stops.at(-1);
    if (s.place.selector === last?.place.selector) {
      same++;
      // A frame or a player has stops of its own that the page cannot see.
      const inner = ['iframe', 'video', 'audio', 'object', 'embed'].includes(s.tag);
      if (same < (inner ? 60 : 12)) continue;
      if (inner) break;
      await p.press('Escape');
      await p.press('Shift+Tab');
      const back = await p.probe('stop');
      out.raws.push({
        rule: 'keyboard-trap',
        place: s.place,
        measured: `${same} presses of Tab stay here${back?.place.selector === s.place.selector ? ', and Shift+Tab does not get out either' : ''}`,
        limit: 'Tab moves on',
        fix: 'Do not cancel the Tab key. Look for preventDefault in its keydown handler.',
        group: 'page',
      });
      break;
    }
    same = 0;
    const seenAt = out.stops.findIndex((x) => x.place.selector === s.place.selector);
    if (seenAt >= 0) {
      const ring = out.stops.slice(seenAt);
      const never = due.filter((d) => !out.stops.some((x) => x.place.selector === d.selector));
      if (never.length && !ring.some((x) => x.modal))
        out.raws.push({
          rule: 'keyboard-trap',
          place: s.place,
          measured: `Tab goes round ${ring.length} ${ring.length === 1 ? 'control' : 'controls'} and never reaches ${never.length} others`,
          limit: 'Tab moves on',
          fix: 'Let focus leave this part of the page.',
          group: 'page',
        });
      else out.whole = true;
      break;
    }
    out.stops.push(s);
    if (s.covered)
      out.raws.push({
        rule: 'focus-covered',
        place: s.place,
        measured: `${s.covered} lies over all of it`,
        limit: 'some of it in view',
        fix: 'Add scroll-padding as high as the bar that stays in place.',
        group: s.covered,
      });
    if (
      out.stops.length <= PICTURED &&
      !TYPED.test(s.place.html) &&
      !['iframe', 'video', 'audio'].includes(s.tag) &&
      s.box.w > 1 &&
      s.box.h > 1 &&
      !s.covered
    ) {
      const box = { x: s.box.x - 10, y: s.box.y - 10, w: Math.min(s.box.w, 900) + 20, h: Math.min(s.box.h, 500) + 20 };
      const on = await p.view(box);
      await p.probe('focus', false);
      const n = changed(on, await p.view(box));
      await p.probe('focus', true);
      await p.tried();
      if (n < 12)
        out.raws.push({
          rule: 'focus-unseen',
          place: s.place,
          measured: `${n} pixels change when Tab lands on it`,
          limit: 'a change you can see',
          fix: 'Add :focus-visible { outline: 3px solid; outline-offset: 2px } and do not remove outlines.',
          group: 'page',
        });
    }
  }
  return out;
}

const walked = (stage: Stage) =>
  once(stage, 'walk', () => stage.at({}, async (p) => (p.press && p.view && p.tried ? press(p as Parameters<typeof press>[0]) : null)));

interface Low {
  text: TextFact;
  read: Reading;
}
/** Text that fails by the pixels behind it: found on a picture of the whole page, then read again up close. */
const lowText = (stage: Stage) =>
  once(stage, 'low text', () =>
    stage.at({}, async (p): Promise<{ all: number; low: Low[]; fine: Set<string> } | null> => {
      if (!p.whole) return null;
      const texts = (await p.probe('texts')).filter((t) => t.under && !unreadable(t));
      await p.probe('sheet', 'no-words', true);
      const wall = await p.whole();
      await p.probe('sheet', 'no-words', false);
      const maybe = texts.filter((t) => (readContrast(t, wall)?.low ?? 21) < needs(t));
      const read = await readClose(p, maybe.slice(0, 150));
      const low: Low[] = [];
      const fine = new Set(texts.filter((t) => !maybe.includes(t)).map((t) => t.place.selector));
      for (const [text, r] of read) {
        if (r.low < needs(text)) low.push({ text, read: r });
        else fine.add(text.place.selector);
      }
      return { all: texts.length, low, fine };
    }),
  );

const named: Answer = async (stage, f) => {
  const said = await stage.at({}, async (p) => (p.spoken ? { is: await p.spoken(f.places[0]!.selector) } : null));
  if (!said?.is) return null;
  // For <input type="image"> without alt text the browser makes up “Submit”, whatever the picture shows.
  if (f.places[0]!.html.includes('type="image"') && /^submit/i.test(said.is.name))
    return { verdict: 'confirms', how: 'asked the browser for the name it gives a screen reader', measured: `only its own word, “${said.is.name}”` };
  return said.is.name
    ? { verdict: 'objects', how: 'asked the browser for the name it gives a screen reader', measured: `“${said.is.name.slice(0, 60)}”` }
    : { verdict: 'confirms', how: 'asked the browser for the name it gives a screen reader', measured: `${said.is.role || 'no role'}, no name` };
};

const elsewhere =
  (rule: string): Answer =>
  async (stage, f) => {
    const at = await once(stage, 'look at 1024', () => stage.at({ width: 1024, height: 800 }, (p) => p.probe('look')));
    const same = at.find((r) => r.rule === rule && r.place.selector === f.places[0]!.selector);
    return same
      ? { verdict: 'confirms', how: 'measured again in a 1024 px window', measured: same.measured }
      : { verdict: 'objects', how: 'measured again in a 1024 px window', measured: 'it is even there, so it comes from the window size' };
  };

export const persona: Reviewer = {
  id: 'persona',
  name: 'Persona',
  about: 'Uses the page: keyboard only, 400% zoom, one thumb, wide spacing, no red and green, less motion',
  async review(stage, board) {
    const base = await stage.at({}, async (p) => ({
      cut: await p.probe('cutText'),
      colour: await p.probe('colourAlone'),
      mouse: await p.probe('mouseOnly'),
      order: await p.probe('order'),
      maybe: await p.probe('pointers'),
      page: await p.probe('page'),
    }));
    board.pin('persona', [...base.colour, ...base.mouse, ...base.order]);
    board.note('persona', 'colour as the only difference, and words that point by colour or place');
    const handled = await stage.at({}, async (p) => {
      if (!p.listens) return null;
      const out: Raw[] = [];
      for (const r of base.maybe)
        if ((await p.listens(r.place.selector)).own.some((t) => ['click', 'mousedown', 'pointerdown', 'mouseup'].includes(t))) out.push(r);
      return out;
    });
    if (handled) board.pin('persona', handled);
    else if (base.maybe.length)
      board.leave(
        'persona',
        `${base.maybe.length} ${base.maybe.length === 1 ? 'thing shows' : 'things show'} the hand cursor and cannot take focus`,
        'Whether they do anything, only the browser knows. The command line asks it.',
      );

    const before = new Set(base.cut.map((r) => r.place.selector));
    const news = (raws: Raw[], rule: string) => raws.filter((r) => !before.has(r.place.selector)).map((r) => ({ ...r, rule }));
    const zoom = await stage.at(ZOOMED, async (p) => ({ flow: await p.probe('reflow'), cut: await p.probe('cutText') }));
    board.pin('persona', [...zoom.flow.raws, ...news(zoom.cut, 'cut-at-zoom')]);
    if (zoom.flow.page > zoom.flow.window + 1 && !zoom.flow.raws.length)
      board.leave(
        'persona',
        `Sideways scrolling at 400% zoom: the page is ${zoom.flow.page} px wide in ${zoom.flow.window} px`,
        zoom.flow.allowed.length
          ? `Only ${zoom.flow.allowed.slice(0, 2).join(', ')} reaches past the edge. Tables, code and drawings may.`
          : 'Nothing drawn reaches past the edge.',
      );
    board.note('persona', '400% zoom (320 × 256 px)');
    board.pin('persona', news(await stage.at({ sheet: 'spacing' }, (p) => p.probe('cutText')), 'cut-when-spaced'));
    board.note('persona', 'wider letter, word and line spacing');
    board.pin('persona', await stage.at(PHONE, (p) => p.probe('targets')));
    board.note('persona', 'size and distance of targets on a 375 px phone');

    const move = await stage.at({ still: true }, (p) => p.probe('motion', stage.how === 'browser'));
    board.pin('persona', move.raws);
    if (move.gifs) board.leave('persona', `Whether ${move.gifs} GIF ${move.gifs === 1 ? 'picture moves' : 'pictures move'}`, 'The browser does not tell.');
    board.note(
      'persona',
      stage.how === 'browser' ? 'what still moves after asking for less motion' : 'what moves, and whether the page has rules for less motion',
    );
    const dim = await lowText(stage);
    if (dim) {
      board.pin(
        'persona',
        dim.low.map(({ text, read }) => lowContrast(text, read.low, read.front, read.behind, ', from pixels')),
      );
      board.note('persona', `the pixels behind ${dim.all} pieces of text`);
    }

    if (board.interact && stage.again) await open(stage, board);
    else
      board.leave(
        'persona',
        'What buttons and menus open: dialogs, mouse menus, messages',
        stage.how === 'browser' ? 'Nothing is pressed unless you ask. Run it with --interact.' : 'A web page cannot press keys for you.',
      );

    const walk = await walked(stage);
    if (!walk) {
      board.leave('persona', 'The real way through with Tab', 'A web page cannot press keys for you. The command line presses Tab and compares the pixels.');
      return;
    }
    board.pin('persona', walk.raws);
    board.note('persona', `${walk.stops.length} real presses of Tab${walk.whole ? ', all the way round' : ''}`);
    const main = await board.ask('main');
    const reached = main ? walk.stops.findIndex((s) => s.place.selector === main.selector) : -1;
    if (reached >= 0) board.note('persona', `“${main!.words}” after ${reached + 1} ${reached ? 'presses' : 'press'}`);
    if (!walk.whole && !walk.raws.some((r) => r.rule === 'keyboard-trap'))
      board.leave('persona', `The keyboard after ${walk.stops.length} stops`, 'The walk stops there, or inside a frame that the page cannot see into.');
    if (base.page.frames)
      board.leave(
        'persona',
        `What is inside ${base.page.frames} ${base.page.frames === 1 ? 'frame' : 'frames'}`,
        'Review the address of the frame on its own.',
      );
  },
  answers: {
    'control-name': named,
    'field-name': named,
    'image-alt': named,
    'frame-title': named,
    'gap-odd': elsewhere('gap-odd'),
    'edge-odd': elsewhere('edge-odd'),
    async contrast(stage, f) {
      if (f.measured.includes('from pixels')) return null;
      const seen = await lowText(stage);
      const how = 'read the pixels behind the words';
      const low = seen?.low.find((l) => l.text.place.selector === f.places[0]!.selector);
      if (low) return { verdict: 'confirms', how, measured: `${ratio(low.read.low)}:1` };
      return seen?.fine.has(f.places[0]!.selector) ? { verdict: 'objects', how, measured: 'they are far enough apart' } : null;
    },
    async 'focus-unseen'(stage, f) {
      const walk = await walked(stage);
      const at = walk?.stops.findIndex((s) => s.place.selector === f.places[0]!.selector) ?? -1;
      if (!walk || at < 0 || at >= PICTURED) return null;
      const bad = walk.raws.find((r) => r.rule === 'focus-unseen' && r.place.selector === f.places[0]!.selector);
      if (walk.stops[at]!.covered) return null;
      return bad
        ? { verdict: 'confirms', how: 'pressed Tab and compared pictures', measured: bad.measured }
        : { verdict: 'objects', how: 'pressed Tab and compared pictures', measured: 'the picture changes' };
    },
    async 'link-dead'(stage, f) {
      const l = await stage.at({}, async (p) => (p.listens ? await p.listens(f.places[0]!.selector) : null));
      if (!l) return null;
      const acts = (list: string[]) => list.some((t) => ['click', 'mousedown', 'pointerdown', 'mouseup'].includes(t));
      if (acts(l.own))
        return {
          verdict: 'objects',
          how: 'asked the browser for its handlers',
          measured: 'it has a click handler, so it does something. A <button> would say so',
        };
      return acts(l.around)
        ? { verdict: 'objects', how: 'asked the browser for its handlers', measured: 'something around it listens for clicks, so it may do something' }
        : { verdict: 'confirms', how: 'asked the browser for its handlers', measured: 'no click handler, here or around it' };
    },
    async 'action-far'(stage, f) {
      const at = (await walked(stage))?.stops.findIndex((s) => s.place.selector === f.places[0]!.selector) ?? -1;
      return at > 20
        ? { verdict: 'confirms', how: 'pressed Tab until it got there', measured: `${at + 1} presses` }
        : at >= 0
          ? { verdict: 'objects', how: 'pressed Tab until it got there', measured: `${at + 1} presses` }
          : null;
    },
  },
};
