// What using the page is like, inside the page: small screens, thumbs, zoom, colour, movement, the keyboard.

import { contrast, deltaE, hex, lab, over, parseColour, type Rgb, type Rgba, ratio, round, seenWith } from '../colour.ts';
import type { Place, Raw, Rect } from '../types.ts';
import {
  alike,
  cut,
  css,
  find,
  isControl,
  isOff,
  name,
  ownText,
  place,
  raw,
  rectOf,
  role,
  seen,
  squash,
  tag,
  textRuns,
  up,
  walk,
  type Win,
  within,
} from './dom.ts';
import { behind, tabbable } from './flow.ts';

export interface TextFact {
  place: Place;
  colour: Rgb;
  /** Text alpha times the opacity of everything around it. */
  alpha: number;
  opacity: number;
  /** Own background inside a see-through group, if there is one. */
  groupFill: Rgb | null;
  large: boolean;
  size: number;
  lines: Rect[];
  /** What is behind it going by the stylesheet, or null when only pixels can tell. */
  under: Rgb | null;
  why: string;
}

/** The parts of the lines that the boxes around them let through, on the whole page. */
function visibleLines(win: Win, el: Element, lines: DOMRect[]): Rect[] {
  const clips: DOMRect[] = [];
  for (let e: Element | null = el; e && e !== win.document.body && e !== win.document.documentElement; e = up(e))
    if (css(win, e).overflow !== 'visible') clips.push(e.getBoundingClientRect());
  const out: Rect[] = [];
  for (const l of lines.slice(0, 12)) {
    const x0 = Math.max(l.left, ...clips.map((c) => c.left));
    const y0 = Math.max(l.top, ...clips.map((c) => c.top));
    const w = Math.min(l.right, ...clips.map((c) => c.right)) - x0;
    const h = Math.min(l.bottom, ...clips.map((c) => c.bottom)) - y0;
    if (w > 2 && h > 2) out.push({ x: x0 + win.scrollX, y: y0 + win.scrollY, w, h });
  }
  return out;
}

/** Every piece of text with its colour. What is behind it is looked up from pixels where there are any. */
export function texts(win: Win): TextFact[] {
  const out: TextFact[] = [];
  const add = (el: Element, colour: Rgba, lines: DOMRect[]) => {
    const s = css(win, el);
    const inView = visibleLines(win, el, lines);
    if (!inView.length) return;
    let opacity = 1;
    let groupFill: Rgb | null = null;
    let under: Rgb | null = null;
    let why = '';
    const layers: Rgba[] = [];
    for (let e: Element | null = el; e; e = up(e)) {
      const c = css(win, e);
      const bg = parseColour(c.backgroundColor);
      const o = Number.parseFloat(c.opacity);
      if (c.backgroundClip === 'text') why = 'the text is filled with a picture or gradient';
      if (c.backgroundImage !== 'none' && !(layers.at(-1)?.[3] === 1)) why ||= 'there is a picture or gradient behind it';
      if (c.mixBlendMode !== 'normal' || (c.filter !== 'none' && c.filter !== '')) why ||= 'a filter or blend mode changes its colours';
      if (bg && bg[3] > 0) layers.push(bg);
      if (o < 1) {
        opacity *= o;
        if (layers.length)
          groupFill = layers
            .slice()
            .reverse()
            .reduce<Rgb>((u, l) => over(l, u), [255, 255, 255]);
      }
      if (bg && bg[3] === 1 && opacity === 1) break;
    }
    const r = lines[0]!;
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (!why && x > 0 && y > 0 && x < win.innerWidth && y < win.innerHeight) {
      const stack = win.document.elementsFromPoint(x, y);
      const mine = stack.findIndex((e) => e === el || el.contains(e));
      const between = stack.slice(mine < 0 ? 0 : mine + 1).filter((e) => !e.contains(el));
      if (
        mine >= 0 &&
        between.some(
          (e) =>
            ['img', 'video', 'canvas', 'svg'].includes(tag(e)) ||
            (parseColour(css(win, e).backgroundColor)?.[3] ?? 0) > 0 ||
            css(win, e).backgroundImage !== 'none',
        )
      )
        why = 'something else on the page is drawn behind it';
    }
    const drawing = el.namespaceURI === SVG;
    if (drawing) why ||= 'it is part of a drawing, over shapes that are not in the stylesheet';
    if (!why) under = opacity === 1 ? layers.reverse().reduce<Rgb>((u, l) => over(l, u), [255, 255, 255]) : null;
    if (!why && opacity < 1) {
      // The whole group fades towards what is behind the outermost see-through element.
      const outer = within(el, (e) => Number.parseFloat(css(win, e).opacity) < 1)!;
      under = behind(win, up(outer));
      if (groupFill) under = over([groupFill[0], groupFill[1], groupFill[2], opacity], under);
    }
    // The letters of a drawing grow and shrink with it.
    const size = Number.parseFloat(s.fontSize) * (drawing ? ((el as SVGGraphicsElement).getScreenCTM?.()?.d ?? 1) : 1);
    out.push({
      place: place(win, el),
      colour: [colour[0], colour[1], colour[2]],
      alpha: colour[3] * opacity,
      opacity,
      groupFill,
      large: size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700),
      size: round(size),
      lines: inView,
      under,
      why,
    });
  };
  for (const t of textRuns(win)) {
    const s = css(win, t.el);
    // Letters in a drawing are painted with fill, not with color.
    const fill = t.el.namespaceURI === SVG ? parseColour(s.fill) : (parseColour(s.getPropertyValue('-webkit-text-fill-color')) ?? parseColour(s.color));
    // Contrast is asked of words. Switched-off controls and lone symbols are exempt.
    if (
      !fill ||
      !/[\p{L}\p{N}]/u.test(t.text) ||
      isOff(within(t.el, isControl) ?? t.el) ||
      within(t.el, (e) => tag(e) === 'label' && Boolean((e as HTMLLabelElement).control && isOff((e as HTMLLabelElement).control!)))
    )
      continue;
    if (fill[3] === 0) continue;
    add(t.el, fill, t.lines);
  }
  for (const el of walk(win.document)) {
    if (!['input', 'textarea'].includes(tag(el)) || !seen(win, el) || isOff(el)) continue;
    const i = el as HTMLInputElement;
    if (['checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden'].includes(i.type)) continue;
    const hint = !i.value && i.placeholder;
    if (!i.value && !hint) continue;
    const fill = parseColour(hint ? win.getComputedStyle(el, '::placeholder').color : css(win, el).color);
    const b = el.getBoundingClientRect();
    const s = css(win, el);
    const [l, t] = [Number.parseFloat(s.borderLeftWidth) + 1, Number.parseFloat(s.borderTopWidth) + 1];
    if (fill) add(el, fill, [new win.DOMRect(b.left + l, b.top + t, Math.max(1, b.width - 2 * l), Math.max(1, b.height - 2 * t))]);
  }
  return out;
}

/** Words around it, in its own block, that are not other links. */
function inSentence(win: Win, el: Element): boolean {
  let block = up(el);
  while (block && css(win, block).display === 'inline') block = up(block);
  if (!block) return false;
  let words = squash((block as HTMLElement).innerText);
  for (const a of block.querySelectorAll('a,button')) words = words.replace(squash((a as HTMLElement).innerText), '');
  return (words.match(/\p{L}/gu)?.length ?? 0) >= 3;
}

/** Targets under 24 px whose 24 px circle meets a neighbour (WCAG 2.5.8 and its exceptions). */
export function targets(win: Win): Raw[] {
  const els = walk(win.document).filter(
    (e) => isControl(e) && !isOff(e) && !['iframe', 'audio', 'video', 'area', 'option'].includes(tag(e)) && seen(win, e) && role(e) !== 'option',
  );
  const boxes = els.map((el) => {
    let b = rectOf(win, el);
    const label = (el as HTMLInputElement).labels?.[0];
    if (label && ['checkbox', 'radio'].includes((el as HTMLInputElement).type) && seen(win, label)) {
      const l = rectOf(win, label);
      const [x, y] = [Math.min(b.x, l.x), Math.min(b.y, l.y)];
      b = { x, y, w: Math.max(b.x + b.w, l.x + l.w) - x, h: Math.max(b.y + b.h, l.y + l.h) - y };
    }
    if (tag(el) === 'a' && css(win, el).display === 'inline')
      for (const c of el.children) {
        const r = rectOf(win, c);
        const [x, y] = [Math.min(b.x, r.x), Math.min(b.y, r.y)];
        if (r.w > 0) b = { x, y, w: Math.max(b.x + b.w, r.x + r.w) - x, h: Math.max(b.y + b.h, r.y + r.h) - y };
      }
    return { el, b };
  });
  const small = (b: Rect) => b.w < 23.5 || b.h < 23.5;
  const out: Raw[] = [];
  for (const { el, b } of boxes) {
    if (!small(b)) continue;
    const s = css(win, el);
    if (s.display === 'inline' && inSentence(win, el)) continue; // in a sentence
    if (['checkbox', 'radio'].includes((el as HTMLInputElement).type) && s.appearance === 'auto' && b.w <= 13.5) continue; // drawn by the browser
    const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
    let near: { el: Element; d: number } | null = null;
    for (const o of boxes) {
      if (o.el === el || el.contains(o.el) || o.el.contains(el)) continue;
      const dx = Math.max(o.b.x - cx, 0, cx - (o.b.x + o.b.w));
      const dy = Math.max(o.b.y - cy, 0, cy - (o.b.y + o.b.h));
      const toBox = Math.hypot(dx, dy);
      const toCircle = small(o.b) ? Math.hypot(o.b.x + o.b.w / 2 - cx, o.b.y + o.b.h / 2 - cy) - 12 : Number.POSITIVE_INFINITY;
      const d = Math.min(toBox, toCircle);
      if (d < 11.5 && (!near || d < near.d)) near = { el: o.el, d };
    }
    if (near)
      out.push(
        raw(win, 'target-small', el, {
          measured: `${Math.round(b.w)} × ${Math.round(b.h)} px, with “${cut(name(win, near.el) || tag(near.el), 30)}” ${Math.max(0, Math.round(near.d))} px from its middle`,
          limit: '24 × 24 px, or 12 px clear around the middle',
          fix: `Give it padding until it is 24 px or more each way. 44 px is easier.`,
          group: `${tag(el)}.${el.getAttribute('class') ?? ''}`,
        }),
      );
  }
  return out;
}

const textIn = (win: Win, box: Element) => walk(box).filter((e) => ownText(e) !== '' && !css(win, e).display.startsWith('inline'));
const SVG = 'http://www.w3.org/2000/svg';
const TWO_WAYS = ['table', 'pre', 'code', 'svg', 'canvas', 'video', 'iframe', 'math', 'textarea', 'object', 'embed'];

export interface Reflow {
  page: number;
  window: number;
  raws: Raw[];
  /** Wide things that are allowed to be wide. */
  allowed: string[];
}
/** At this width, does the page scroll sideways, and what makes it? */
export function reflow(win: Win): Reflow {
  const root = win.document.scrollingElement ?? win.document.documentElement;
  const wide = win.document.documentElement.clientWidth;
  const facts: Reflow = { page: root.scrollWidth, window: wide, raws: [], allowed: [] };
  // Running text in a box that scrolls sideways has to be read back and forth, line by line.
  for (const box of walk(win.document.body)) {
    const o = css(win, box).overflowX;
    if ((o !== 'auto' && o !== 'scroll') || box.scrollWidth <= box.clientWidth + 8 || !seen(win, box) || within(box, (e) => TWO_WAYS.includes(tag(e))))
      continue;
    const text = textIn(win, box).find(
      (e) =>
        e.getBoundingClientRect().width > box.clientWidth + 8 &&
        squash((e as HTMLElement).innerText).length > 80 &&
        !within(e, (x) => TWO_WAYS.includes(tag(x))),
    );
    if (text)
      facts.raws.push(
        raw(win, 'sideways-scroll', text, {
          measured: `lines ${Math.round(text.getBoundingClientRect().width)} px long in a box ${box.clientWidth} px wide that scrolls sideways`,
          limit: `${box.clientWidth} px`,
          fix: 'Let the text wrap to the width of its box.',
          group: 'box',
        }),
      );
  }
  if (root.scrollWidth <= wide + 1) return facts;
  const past = walk(win.document.body).filter((el) => {
    if (!seen(win, el)) return false;
    const r = el.getBoundingClientRect();
    if (r.right + win.scrollX <= wide + 1) return false;
    return !within(up(el) ?? el, (e) => e !== win.document.body && e !== win.document.documentElement && css(win, e).overflowX !== 'visible');
  });
  // The deepest elements that stick out, not the boxes stretched around them.
  const tips = past.filter((el) => !past.some((o) => o !== el && el.contains(o)));
  for (const el of tips) {
    if (within(el, (e) => TWO_WAYS.includes(tag(e)) || e.getAttribute('role') === 'table')) {
      facts.allowed.push(place(win, el).selector);
      continue;
    }
    const r = el.getBoundingClientRect();
    facts.raws.push(
      raw(win, 'sideways-scroll', el, {
        measured: `the page is ${root.scrollWidth} px wide in a ${wide} px window. This reaches ${Math.round(r.right + win.scrollX)} px`,
        limit: `${wide} px`,
        fix: 'Replace its fixed width with max-width: 100%, or let the row wrap.',
        group: 'page',
      }),
    );
  }
  return facts;
}

/** Text whose box hides part of it. */
export function cutText(win: Win): Raw[] {
  const out: Raw[] = [];
  const done = new Set<Element>();
  for (const { el } of textRuns(win)) {
    const box = within(el, (e) => {
      const s = css(win, e);
      return s.overflowX !== 'visible' || s.overflowY !== 'visible';
    });
    if (!box || done.has(box) || box === win.document.documentElement || box === win.document.body) continue;
    const s = css(win, box);
    const hides = (o: string) => o === 'hidden' || o === 'clip';
    const range = win.document.createRange();
    range.selectNodeContents(el);
    const t = range.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const right = hides(s.overflowX) ? t.right - b.right : 0;
    const down = hides(s.overflowY) ? t.bottom - b.bottom : 0;
    const line = Number.parseFloat(css(win, el).lineHeight) || Number.parseFloat(css(win, el).fontSize) * 1.2;
    if (right <= 2 && down <= line * 0.35) continue;
    if (right > t.width - 1 || down > t.height - 1) continue; // wholly outside: a slider or a closed panel, not a cut
    done.add(box);
    out.push(
      raw(win, 'cut', box, {
        measured: right > 2 ? `${Math.round(right)} px of the text is past the right edge` : `${Math.round(down)} px of the text is below the bottom edge`,
        limit: 'all of it in view',
        fix: down > 0 ? 'Use min-height in place of height, so the box can grow.' : 'Let the text wrap: remove white-space: nowrap or the fixed width.',
      }),
    );
  }
  return out;
}

export function colourAlone(win: Win): Raw[] {
  const out: Raw[] = [];
  const all = walk(win.document);
  for (const el of all) {
    if (tag(el) !== 'a' || role(el) !== 'link' || !seen(win, el)) continue;
    const words = squash((el as HTMLElement).innerText);
    let block = up(el);
    while (block && css(win, block).display.startsWith('inline')) block = up(block);
    if (!block || !words || within(el, (e) => tag(e) === 'nav')) continue;
    const beside = ownText(block);
    if (beside.replace(/[^\p{L}]/gu, '').length < 8 || css(win, el).display !== 'inline') continue;
    const [s, b] = [css(win, el), css(win, block)];
    const marked = (e: Element) => {
      const c = css(win, e);
      return c.textDecorationLine !== 'none' || (Number.parseFloat(c.borderBottomWidth) > 0 && c.borderBottomStyle !== 'none') || c.backgroundImage !== 'none';
    };
    const bg = behind(win, el);
    if (
      marked(el) ||
      Array.from(el.children).some((c) => marked(c) || ['img', 'svg'].includes(tag(c))) ||
      s.fontWeight !== b.fontWeight ||
      s.fontStyle !== b.fontStyle ||
      deltaE(lab(bg), lab(behind(win, block))) > 5
    )
      continue;
    const [mine, theirs] = [parseColour(s.color), parseColour(b.color)];
    if (!mine || !theirs) continue;
    const c = contrast(over(mine, bg), over(theirs, bg));
    if (c >= 3) continue;
    out.push(
      raw(win, 'link-colour-only', el, {
        measured:
          c < 1.02
            ? `the colour of the text around it, ${hex(over(mine, bg))}, and no underline`
            : `${hex(over(mine, bg))} beside ${hex(over(theirs, bg))}: contrast ${ratio(c)}, no underline`,
        limit: 'an underline, or contrast 3 with the text around it',
        fix: 'Underline links that sit in text.',
        group: hex(over(mine, bg)),
      }),
    );
  }

  // Small marks of one size in several colours, with no words that tell them apart.
  const marks = new Map<string, { el: Element; c: Rgb }[]>();
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (
      r.width > 32 ||
      r.height > 32 ||
      r.width < 4 ||
      !seen(win, el) ||
      squash(el.textContent) ||
      el.children.length ||
      isControl(el) ||
      ['img', 'input'].includes(tag(el))
    )
      continue;
    const c = parseColour(css(win, el).backgroundColor);
    const drawn = css(win, el);
    // A mask or a picture gives it a shape, so colour is not all there is.
    if (drawn.backgroundImage !== 'none' || (drawn.maskImage !== 'none' && drawn.maskImage !== '') || within(el, isControl)) continue;
    if (!c || c[3] < 0.9 || name(win, el) || el.getAttribute('title')) continue;
    const key = `${tag(el)} ${Math.round(r.width)}x${Math.round(r.height)} ${css(win, el).borderRadius}`;
    marks.set(key, [...(marks.get(key) ?? []), { el, c: [c[0], c[1], c[2]] }]);
  }
  for (const [key, l] of marks) {
    const colours = [...new Set(l.map((m) => hex(m.c)))];
    if (colours.length < 2 || l.length < 3) continue;
    // A legend, or a word beside each mark that changes with the colour, says the same thing twice.
    const word = (m: { el: Element }) => squash((up(m.el) as HTMLElement | null)?.innerText).toLowerCase();
    const byColour = new Map(colours.map((c) => [c, l.filter((m) => hex(m.c) === c).map(word)]));
    const shared = (list: string[]) => (list[0] ?? '').split(/\W+/).filter((w) => w.length > 1 && list.every((t) => t.split(/\W+/).includes(w)));
    const told =
      colours.every((c) => shared(byColour.get(c)!).some((w) => colours.every((o) => o === c || !byColour.get(o)!.some((t) => t.split(/\W+/).includes(w))))) &&
      [...byColour.values()].some((v) => v.length > 1);
    if (told || colours.length === l.length) continue;
    let worst = { d: Number.POSITIVE_INFINITY, a: l[0]!.c, b: l[0]!.c };
    for (const a of l)
      for (const b of l) {
        if (hex(a.c) === hex(b.c)) continue;
        const d = Math.min(...(['protanopia', 'deuteranopia'] as const).map((v) => deltaE(lab(seenWith(v, a.c)), lab(seenWith(v, b.c)))));
        if (d < worst.d) worst = { d, a: a.c, b: b.c };
      }
    out.push(
      raw(win, 'status-colour-only', l[0]!.el, {
        measured: `${l.length} marks in ${colours.length} colours, no words. ${hex(worst.a)} and ${hex(worst.b)} differ by ${round(deltaE(lab(worst.a), lab(worst.b)))}, and by ${round(worst.d)} to someone red-green colour blind`,
        limit: 'a word or a shape as well',
        fix: 'Write the state next to each mark, or give each state its own shape.',
        group: key,
      }),
    );
  }

  const COLOUR =
    /\b(?:(?:fields?|items?|links?|text|words?|options?|rows?|entries|marked|shown|highlighted|written|displayed)\s+(?:are\s+|is\s+)?(?:marked\s+|shown\s+|highlighted\s+)?in\s+(?:red|green|blue|yellow|orange|gr[ae]y|purple|pink)|(?:the|a)\s+(?:red|green|blue|yellow|orange|gr[ae]y|purple|pink)\s+(?:button|link|icon|box|text|field|arrow|dot|circle|square|area|items?|fields?))\b/i;
  const WHERE =
    /\b(?:(?:button|link|menu|box|form|field|column|panel|sidebar|icon|list|section)\s+(?:is\s+|are\s+)?(?:(?:on|to|at|in)\s+the\s+(?:left|right|top|bottom|upper|lower|far)|below|above)|(?:round|square|circular|triangular|big|large|small)\s+(?:button|icon)|(?:left|right)[- ]hand\s+(?:side|column|menu|panel))\b/i;
  for (const { el } of textRuns(win)) {
    if (within(el, (e) => ['nav', 'pre', 'code'].includes(tag(e)))) continue;
    const text = squash((el as HTMLElement).innerText);
    const hit = COLOUR.exec(text) ?? WHERE.exec(text);
    if (hit)
      out.push(
        raw(win, 'sense-words', el, {
          measured: `“${cut(hit[0], 60)}”`,
          limit: 'a name as well as a colour, shape or place',
          fix: 'Name the thing: “Choose Save, on the right”.',
          weight: COLOUR.test(text) ? 'slows' : 'look',
        }),
      );
  }
  return out;
}

export interface Motion {
  raws: Raw[];
  /** The page has rules for people who ask for less motion. */
  asks: boolean;
  gifs: number;
}
/** What is still moving. `reduced` is true when the browser has asked the page for less motion. */
export function motion(win: Win, reduced: boolean): Motion {
  const out: Raw[] = [];
  let asks = false;
  const search = (rules: CSSRuleList) => {
    for (const r of rules) {
      const m = r as CSSMediaRule;
      if (m.media?.mediaText.includes('prefers-reduced-motion')) asks = true;
      if (m.cssRules) search(m.cssRules);
    }
  };
  for (const sheet of win.document.styleSheets) {
    try {
      search(sheet.cssRules);
    } catch {
      // A stylesheet from another site cannot be read.
    }
  }
  for (const a of win.document.getAnimations()) {
    const e = a.effect as KeyframeEffect | null;
    const el = e?.target;
    if (!e || !el || a.playState !== 'running' || !seen(win, el)) continue;
    const t = e.getComputedTiming();
    const long = t.endTime === Number.POSITIVE_INFINITY || Number(t.endTime) > 5000;
    const moves = e
      .getKeyframes()
      .some((k) =>
        [
          'transform',
          'translate',
          'rotate',
          'scale',
          'left',
          'top',
          'right',
          'bottom',
          'marginLeft',
          'marginTop',
          'opacity',
          'visibility',
          'backgroundPosition',
          'offsetDistance',
        ].some((p) => p in k),
      );
    if (!long || !moves || within(el, (x) => ['progressbar', 'status'].includes(x.getAttribute('role') ?? '') || x.getAttribute('aria-busy') === 'true'))
      continue;
    if (!reduced && asks) continue;
    out.push(
      raw(win, 'motion', el, {
        measured: `${t.iterations === Number.POSITIVE_INFINITY ? 'repeats for ever' : `runs ${round(Number(t.endTime) / 1000)} s`}${reduced ? ', also when the browser asks for less motion' : ', and no rule for people who ask for less'}`,
        limit: '5 seconds, or a way to stop it',
        fix: 'Turn it off inside @media (prefers-reduced-motion: reduce), and give it a pause button.',
        group: (a as CSSAnimation).animationName ?? 'animation',
      }),
    );
  }
  for (const el of walk(win.document)) {
    const t = tag(el);
    if (t === 'marquee' || t === 'blink')
      out.push(raw(win, 'motion', el, { measured: `<${t}>`, limit: '5 seconds, or a way to stop it', fix: 'Write it as still text.', group: t }));
    if (t === 'video' && (el as HTMLVideoElement).autoplay && (el as HTMLVideoElement).loop && !(el as HTMLVideoElement).controls && seen(win, el))
      out.push(
        raw(win, 'motion', el, {
          measured: 'a video that starts by itself and loops, with no controls',
          limit: '5 seconds, or a way to stop it',
          fix: 'Add controls, or show a still picture when the person asks for less motion.',
          group: 'video',
        }),
      );
  }
  return { raws: out, asks, gifs: Array.from(win.document.images).filter((i) => /\.gif([?#]|$)/i.test(i.currentSrc || i.src) && seen(win, i)).length };
}

/** Things with a click handler in the HTML that the keyboard cannot reach. */
export function mouseOnly(win: Win): Raw[] {
  const out: Raw[] = [];
  for (const el of walk(win.document)) {
    if (!seen(win, el) || el === win.document.body) continue;
    const click = ['onclick', 'onmousedown', 'onmouseup', 'ondblclick'].find((a) => el.hasAttribute(a));
    const says = ['button', 'link', 'checkbox', 'switch', 'tab', 'menuitem', 'radio'].includes(el.getAttribute('role') ?? '');
    const native = el.matches('a[href],button,input,select,textarea,summary,label,option,area');
    const unlinked =
      tag(el) === 'a' && !el.hasAttribute('href') && !el.id && !el.getAttribute('name') && !el.hasAttribute('role') && css(win, el).cursor === 'pointer';
    if (native || (el as HTMLElement).tabIndex >= 0 || (!click && !says && !unlinked)) continue;
    // Roving focus: one tab, menu item or radio in the group takes Tab, the arrow keys do the rest.
    if (
      says &&
      within(up(el) ?? el, (e) => ['tablist', 'menu', 'menubar', 'radiogroup', 'toolbar', 'listbox', 'tree', 'grid'].includes(e.getAttribute('role') ?? '')) &&
      el.hasAttribute('tabindex')
    )
      continue;
    if (el.querySelector('a[href],button,input,select,textarea,[tabindex]')) continue;
    out.push(
      raw(win, 'mouse-only', el, {
        measured: `<${tag(el)}${click ? ` ${click}` : says ? ` role="${el.getAttribute('role')}"` : ''}> and no tabindex`,
        limit: 'reached with Tab, worked with Enter',
        fix: 'Make it a <button>, or a link with an address.',
        ...alike(el),
      }),
    );
  }
  for (const el of walk(win.document)) {
    if (
      seen(win, el) &&
      ['onmouseover', 'onmouseenter'].some((a) => el.hasAttribute(a)) &&
      !el.hasAttribute('onfocus') &&
      !within(el, (e) => e.hasAttribute('onfocusin'))
    )
      out.push(
        raw(win, 'mouse-only', el, {
          measured: `onmouseover and no onfocus on <${tag(el)}>`,
          limit: 'the same for the keyboard',
          fix: 'Do the same on focus, or write the content in the page.',
        }),
      );
  }
  return out;
}

/** Orders that the page itself changes: positive tabindex, and boxes that flex or grid moved. */
export function order(win: Win): Raw[] {
  const out: Raw[] = [];
  const all = walk(win.document);
  const jump = all.filter((e) => tabbable(win, e) && (e as HTMLElement).tabIndex > 0);
  const plain = all.filter((e) => tabbable(win, e) && (e as HTMLElement).tabIndex === 0);
  for (const el of jump) {
    const ahead = plain.filter((p) => p.compareDocumentPosition(el) & 4).length;
    const sorted = jump.every((e, i) => i === 0 || (e as HTMLElement).tabIndex >= (jump[i - 1] as HTMLElement).tabIndex);
    if (ahead || !sorted)
      out.push(
        raw(win, 'tab-order', el, {
          measured: `tabindex="${(el as HTMLElement).tabIndex}" puts it before ${ahead} ${ahead === 1 ? 'control' : 'controls'} that come first on the page`,
          limit: 'the order you read in',
          fix: 'Remove the tabindex and put it in the right place in the HTML.',
          group: 'tabindex',
        }),
      );
  }
  for (const el of all) {
    const s = css(win, el);
    if (!/flex|grid/.test(s.display)) continue;
    const kids = Array.from(el.children).filter(
      (k) => seen(win, k) && k.getBoundingClientRect().height <= 120 && (tabbable(win, k) || Array.from(k.querySelectorAll('*')).some((e) => tabbable(win, e))),
    );
    for (let i = 1; i < kids.length; i++) {
      const [a, b] = [kids[i - 1]!.getBoundingClientRect(), kids[i]!.getBoundingClientRect()];
      const rtl = s.direction === 'rtl';
      const row = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) * 0.5;
      const back = row ? (rtl ? b.left >= a.right - 1 : b.right <= a.left + 1) : b.bottom <= a.top + 1 && Math.min(a.right, b.right) > Math.max(a.left, b.left);
      if (!back) continue;
      out.push(
        raw(win, 'tab-order', kids[i]!, {
          measured: `comes ${row ? (rtl ? 'right of' : 'left of') : 'above'} the control that Tab reaches before it`,
          limit: 'the order you read in',
          fix: 'Change the order in the HTML, not with order or row-reverse.',
          group: 'layout',
        }),
      );
      break;
    }
  }
  return out;
}

export interface Stop {
  place: Place;
  tag: string;
  /** In the window, for a picture of it. */
  box: Rect;
  covered: string | null;
  /** Inside an open dialog, which is meant to keep the keyboard. */
  modal: boolean;
  /** The look of it, for a page that cannot take pictures of itself. */
  skin: string;
}
function active(win: Win): Element | null {
  let el = win.document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return !el || el === win.document.body || el === win.document.documentElement ? null : el;
}
function skin(win: Win, el: Element): string {
  const parts: string[] = [];
  const label = (el as HTMLInputElement).labels?.[0];
  for (const e of [el, up(el), el.nextElementSibling, label].filter((x): x is Element => Boolean(x)))
    for (const p of [undefined, '::before', '::after']) {
      const s = win.getComputedStyle(e, p);
      parts.push(
        [
          s.outlineStyle === 'none' || s.outlineWidth === '0px' ? '' : `${s.outlineStyle}${s.outlineWidth}${s.outlineColor}`,
          s.boxShadow,
          s.borderColor,
          s.borderWidth,
          s.backgroundColor,
          s.backgroundImage,
          s.color,
          s.textDecoration,
          s.transform,
          s.opacity,
          s.content,
        ].join('~'),
      );
    }
  return parts.join('|');
}
/** Where the keyboard is now. */
export function stop(win: Win): Stop | null {
  const el = active(win);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const spots = [
    [0.5, 0.5],
    [0.1, 0.2],
    [0.9, 0.2],
    [0.1, 0.8],
    [0.9, 0.8],
  ]
    .map(([x, y]) => [r.left + r.width * x!, r.top + r.height * y!] as const)
    .filter(([x, y]) => x >= 0 && y >= 0 && x < win.innerWidth && y < win.innerHeight);
  const root = el.getRootNode() as Document;
  let cover: Element | null = null;
  const label = (el as HTMLInputElement).labels?.[0];
  if (spots.length && r.width > 2 && r.height > 2 && seen(win, el)) {
    const hits = spots.map(([x, y]) => root.elementFromPoint(x, y));
    if (
      hits.every(
        (h) =>
          h && h !== el && !el.contains(h) && !h.contains(el) && !label?.contains(h) && within(h, (e) => ['fixed', 'sticky'].includes(css(win, e).position)),
      )
    )
      cover = hits[0]!;
  }
  return {
    place: place(win, el),
    tag: tag(el),
    box: { x: r.left, y: r.top, w: r.width, h: r.height },
    covered: cover ? place(win, cover).selector : null,
    modal:
      within(el, (e) => tag(e) === 'dialog' || ['dialog', 'alertdialog'].includes(e.getAttribute('role') ?? '') || e.getAttribute('aria-modal') === 'true') !==
      null,
    skin: skin(win, el),
  };
}
/** A field you type in shows a caret, which counts as focus you can see. */
export const typedIn = (el: Element) =>
  tag(el) === 'textarea' ||
  (el as HTMLElement).isContentEditable ||
  (tag(el) === 'input' && !['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'range', 'color', 'file'].includes((el as HTMLInputElement).type));

/** Everything Tab should reach, by the rules: one radio button stands for its group. */
export function tabstops(win: Win): Place[] {
  const groups = new Set<string>();
  return walk(win.document)
    .filter((el) => {
      if (!tabbable(win, el) || !seen(win, el)) return false;
      if ((el as HTMLInputElement).type !== 'radio' || tag(el) !== 'input') return true;
      const n = el.getAttribute('name') ?? '';
      if (groups.has(n)) return false;
      groups.add(n);
      return true;
    })
    .map((el) => place(win, el));
}

export interface Brought {
  /** In the window, after scrolling to it. */
  box: Rect;
  lines: Rect[];
  /** Nothing lies over it. */
  top: boolean;
}
/** Scrolls to an element, so that it can be looked at where it really is. */
export function bring(win: Win, selector: string): Brought | null {
  const el = find(win, selector);
  if (!el) return null;
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  const lines: DOMRect[] = [];
  for (const n of el.childNodes) {
    if (n.nodeType !== 3 || !squash(n.nodeValue)) continue;
    const range = win.document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) lines.push(r);
  }
  const b = el.getBoundingClientRect();
  const inView = visibleLines(win, el, lines.length ? lines : [b]).map((l) => ({ ...l, x: l.x - win.scrollX, y: l.y - win.scrollY }));
  const r = inView[0] ?? { x: b.left, y: b.top, w: b.width, h: b.height };
  const hit = win.document.elementFromPoint(r.x + Math.min(r.w / 2, 40), r.y + r.h / 2);
  return { box: { x: b.left, y: b.top, w: b.width, h: b.height }, lines: inView, top: hit !== null && (hit === el || el.contains(hit) || hit.contains(el)) };
}

/** For a page that cannot press Tab: the look of each control with and without focus. */
export function focusLooks(win: Win): { place: Place; same: boolean }[] {
  const out: { place: Place; same: boolean }[] = [];
  const was = win.document.activeElement as HTMLElement | null;
  for (const el of walk(win.document)) {
    if (!tabbable(win, el) || ['iframe', 'video', 'audio'].includes(tag(el)) || typedIn(el) || !seen(win, el)) continue;
    const h = el as HTMLElement;
    h.blur();
    const before = skin(win, el);
    h.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
    if (active(win) !== el) continue;
    out.push({ place: place(win, el), same: skin(win, el) === before });
    h.blur();
  }
  was?.focus?.({ preventScroll: true });
  return out;
}

/** Things that show the hand cursor, are not controls and cannot take focus. Whether they do anything, the browser has to say. */
export function pointers(win: Win): Raw[] {
  return walk(win.document)
    .filter((el) => {
      if (css(win, el).cursor !== 'pointer' || (el as HTMLElement).tabIndex >= 0 || !seen(win, el) || el.hasAttribute('onclick')) return false;
      const parent = up(el);
      if (parent && css(win, parent).cursor === 'pointer') return false;
      return !within(el, (e) => isControl(e) || tag(e) === 'label') && !el.querySelector('a[href],button,input,select,textarea,[tabindex]');
    })
    .slice(0, 40)
    .map((el) =>
      raw(win, 'mouse-only', el, {
        measured: `<${tag(el)}> with a click handler and no tabindex`,
        limit: 'reached with Tab, worked with Enter',
        fix: 'Make it a <button>, or a link with an address.',
        ...alike(el),
      }),
    );
}

/** How far the page really moves sideways when pushed. */
export function push(win: Win): number {
  const y = win.scrollY;
  win.scrollTo({ left: 10_000, top: y, behavior: 'instant' });
  const x = win.scrollX;
  win.scrollTo({ left: 0, top: y, behavior: 'instant' });
  return Math.round(x);
}

/** A larger control that goes to the same address (WCAG 2.5.8, the "equivalent" exception). */
export function bigger(win: Win, selector: string): string | null {
  const el = find(win, selector) as HTMLAnchorElement | null;
  if (!el?.href) return null;
  const other = Array.from(win.document.querySelectorAll('a[href]')).find((a) => {
    const r = a.getBoundingClientRect();
    return a !== el && (a as HTMLAnchorElement).href === el.href && r.width >= 24 && r.height >= 24 && seen(win, a);
  });
  return other ? place(win, other).selector : null;
}
