// Accessibility, inside the page: what a screen reader is told, against what is drawn.

import type { Raw } from '../types.ts';
import { cut, alike, css, isControl, isOff, name, ownText, raw, role, seen, silent, squash, tag, up, walk, type Win, within } from './dom.ts';
import { guess } from './language.ts';

const ROLES = new Set(
  'alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox sectionfooter sectionheader separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem text'.split(
    ' ',
  ),
);
const STATE: Record<string, string[]> = {
  checkbox: ['aria-checked'],
  radio: ['aria-checked'],
  switch: ['aria-checked'],
  menuitemcheckbox: ['aria-checked'],
  menuitemradio: ['aria-checked'],
  slider: ['aria-valuenow'],
  scrollbar: ['aria-valuenow'],
  combobox: ['aria-expanded'],
  heading: ['aria-level'],
};
const decorative = (el: Element) => ['presentation', 'none'].includes(el.getAttribute('role') ?? '');

function images(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  for (const el of all) {
    const t = tag(el);
    const pic =
      t === 'img' ||
      t === 'area' ||
      (t === 'input' && (el as HTMLInputElement).type === 'image') ||
      ['img', 'image'].includes(el.getAttribute('role') ?? '') ||
      t === 'object' ||
      t === 'embed' ||
      t === 'canvas';
    if (!pic || silent(win, el) || decorative(el)) continue;
    if (t === 'area' && !el.hasAttribute('href')) continue;
    if (t !== 'area' && !el.getClientRects().length) continue;
    const alt = el.getAttribute('alt');
    const said = name(win, el);
    const control = within(up(el) ?? el, isControl);
    if (!said) {
      if (t === 'img' && alt !== null && !el.hasAttribute('role')) continue; // alt="" says it is decoration
      if ((t === 'object' || t === 'canvas') && squash(el.textContent)) continue;
      // A control with only this picture in it is one fault, told once, as a control with no name.
      if (control) continue;
      const src = squash(el.getAttribute('src') ?? el.getAttribute('data'))
        .replace(/^data:.*/, '')
        .split(/[?#]/)[0]!
        .split('/')
        .pop()!;
      out.push(
        raw(win, 'image-alt', el, {
          measured: `${alt === null ? 'no alt text' : 'empty alt text'}${src ? `, so “${cut(src, 40)}” may be read out` : ''}`,
          limit: t === 'input' || t === 'area' ? 'a name for what it does' : 'alt text, or alt="" if it is decoration',
          fix:
            t === 'input' || t === 'area'
              ? 'Add alt text that says what happens when you use it.'
              : 'Add alt text that says what the picture tells you. If it tells nothing, use alt="".',
          group: t,
        }),
      );
      continue;
    }
    if (alt === null || alt === '') continue;
    const file = /^[\w\-. ]+\.(png|jpe?g|gif|svg|webp|avif|bmp)$/i.test(alt.trim());
    const empty =
      /^(an? )?(image|photo|photograph|picture|graphic|icon|logo|img|pic|click|click here|spacer|banner|untitled|button|alt|alt text|placeholder|image ?\d+)$/i.test(
        alt.trim(),
      );
    if (file || empty) {
      out.push(
        raw(win, 'alt-words', el, {
          measured: `alt="${cut(alt, 60)}"`,
          limit: 'what the picture tells you',
          fix: 'Describe what is in the picture, or what the button does.',
        }),
      );
      continue;
    }
    const near = control ? squash((control as HTMLElement).innerText) : squash((el.nextElementSibling as HTMLElement | null)?.innerText);
    if (near && near.toLowerCase() === squash(alt).toLowerCase())
      out.push(
        raw(win, 'alt-words', el, {
          measured: `alt="${cut(alt, 60)}" repeats the words beside it`,
          limit: 'said once',
          fix: 'Use alt="", because the words are already there.',
          weight: 'look',
        }),
      );
  }
  return out;
}

function controls(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  for (const el of all) {
    const t = tag(el);
    const own = el.getAttribute('role');
    if (own !== null) {
      const first = squash(own).toLowerCase().split(' ').filter(Boolean);
      if (first.length && !first.some((r) => ROLES.has(r) || r.startsWith('doc-') || r.startsWith('graphics-')))
        out.push(
          raw(win, 'role-unknown', el, {
            measured: `role="${cut(own, 40)}"`,
            limit: 'a role from WAI-ARIA',
            fix: 'Use a role that exists, or the HTML element made for this.',
            group: own,
          }),
        );
      const need = STATE[first[0] ?? ''];
      const native = t === 'input' || t === 'select' || t === 'option' || /^h[1-6]$/.test(t);
      if (need && !native && !silent(win, el) && !need.some((a) => el.hasAttribute(a)))
        out.push(
          raw(win, 'role-state', el, {
            measured: `role="${first[0]}" without ${need[0]}`,
            limit: `${need[0]} kept up to date`,
            fix: t === 'div' || t === 'span' ? `Use the HTML element for this, or set ${need[0]}.` : `Set ${need[0]}.`,
            weight: first[0] === 'heading' ? 'look' : 'stops',
          }),
        );
    }
    for (const a of ['aria-labelledby', 'aria-describedby'] as const) {
      const ids = squash(el.getAttribute(a)).split(' ').filter(Boolean);
      const root = el.getRootNode() as Document;
      const gone = ids.filter((id) => !root.getElementById(id));
      if (gone.length)
        out.push(
          raw(win, 'id-missing', el, {
            measured: `${a} points at “${cut(gone.join(' '), 40)}”, which is not on the page`,
            limit: 'an id that exists',
            fix: `Point ${a} at the element with the words, or remove it.`,
          }),
        );
    }
    if (t === 'label' && el.getAttribute('for')) {
      const id = el.getAttribute('for')!;
      const root = el.getRootNode() as Document;
      const same = Array.from(root.querySelectorAll('[id]')).filter((e) => e.id === id);
      if (!same.length && seen(win, el))
        out.push(
          raw(win, 'id-missing', el, {
            measured: `for="${cut(id, 40)}" matches no field`,
            limit: 'the id of its field',
            fix: `Give the field id="${cut(id, 40)}".`,
          }),
        );
      if (same.length > 1)
        out.push(
          raw(win, 'id-twice', el, {
            measured: `${same.length} elements have id="${cut(id, 40)}"`,
            limit: 'one',
            fix: 'Give each field its own id and point each label at one.',
          }),
        );
    }
    if (isControl(el) && t !== 'iframe' && t !== 'audio' && t !== 'video') {
      const hidden = within(el, (e) => e.getAttribute('aria-hidden') === 'true');
      if (hidden && !isOff(el) && (el as HTMLElement).tabIndex >= 0 && css(win, el).visibility === 'visible' && el.getClientRects().length)
        out.push(
          raw(win, 'hidden-focus', el, {
            measured: 'inside aria-hidden="true", and Tab still lands on it',
            limit: 'hidden from both or from neither',
            fix: 'Remove aria-hidden, or add tabindex="-1".',
          }),
        );
      if (silent(win, el) || !el.getClientRects().length) continue;
      const field = ['input', 'select', 'textarea'].includes(t)
        ? !['button', 'submit', 'reset', 'image'].includes((el as HTMLInputElement).type)
        : ['textbox', 'searchbox', 'combobox', 'spinbutton', 'slider'].includes(role(el));
      const said = name(win, el);
      if (!said && t !== 'area' && !(t === 'input' && (el as HTMLInputElement).type === 'image')) {
        const pic = el.querySelector('img,svg');
        out.push(
          raw(win, field ? 'field-name' : 'control-name', el, {
            measured: `no name${pic ? ', only a picture inside' : ''}. A screen reader says “${field ? 'edit' : role(el) || 'button'}”`,
            limit: 'a name',
            fix: field
              ? 'Add a <label for="…"> that points at this field.'
              : pic
                ? 'Add aria-label with what it does, or alt text on the picture.'
                : 'Put words in it.',
            group: field ? 'field' : `${role(el)} ${pic ? 'picture' : 'empty'}`,
          }),
        );
      } else if (!field && el.hasAttribute('aria-label')) {
        const words = squash((el as HTMLElement).innerText).toLowerCase();
        // Words in brackets are an aside: WCAG 2.5.3 does not ask for them. The rest has to be there, in order.
        const plain = (s: string) =>
          s
            .replace(/\([^)]*\)/g, ' ')
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim()
            .split(' ');
        const name2 = plain(said.toLowerCase());
        let at = 0;
        for (const w of name2) if (w === plain(words)[at]) at++;
        if (words.length > 2 && /\p{L}{2}/u.test(words) && at < plain(words).length)
          out.push(
            raw(win, 'label-in-name', el, {
              measured: `shows “${cut(words, 40)}”, is called “${cut(said, 40)}”`,
              limit: 'the shown words, somewhere in the name',
              fix: `Start the aria-label with “${cut(words, 40)}”, or drop it.`,
            }),
          );
      }
    }
    if (t === 'iframe' && !silent(win, el) && seen(win, el) && !name(win, el))
      out.push(raw(win, 'frame-title', el, { measured: 'no title', limit: 'a title', fix: 'Add title="…" that says what is in the frame.' }));
  }
  return out;
}

function groups(win: Win, all: Element[]): Raw[] {
  const sets = new Map<string, Element[]>();
  for (const el of all) {
    const t = (el as HTMLInputElement).type;
    const n = el.getAttribute('name');
    if (tag(el) === 'input' && (t === 'radio' || t === 'checkbox') && n && !silent(win, el)) sets.set(`${t} ${n}`, [...(sets.get(`${t} ${n}`) ?? []), el]);
  }
  const out: Raw[] = [];
  const told = new Set<Element | null>();
  for (const [key, l] of sets) {
    if (l.length < 2) continue;
    const box = within(l[0]!, (e) => ['fieldset'].includes(tag(e)) || ['group', 'radiogroup'].includes(e.getAttribute('role') ?? ''));
    if (box && l.every((e) => box.contains(e)) && name(win, box)) continue;
    told.add(box);
    out.push(
      raw(win, 'group-name', l[0]!, {
        measured: `${l.length} ${key.split(' ')[0] === 'radio' ? 'radio buttons' : 'checkboxes'} named “${cut(key.split(' ').slice(1).join(' '), 30)}”, ${box ? 'in a group with no name' : 'in no group'}`,
        limit: 'a group that is read with its question',
        fix: 'Wrap them in <fieldset> and put the question in <legend>.',
      }),
    );
  }
  for (const el of all)
    if (tag(el) === 'fieldset' && !name(win, el) && !silent(win, el) && !told.has(el))
      out.push(
        raw(win, 'group-name', el, {
          measured: '<fieldset> with no words in a <legend>',
          limit: 'a group that is read with its question',
          fix: 'Put the question in <legend>, or drop the fieldset.',
        }),
      );
  return out;
}

function structure(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  const doc = win.document;
  const body = doc.body;
  const heads = all.filter((e) => role(e) === 'heading' && !silent(win, e) && e.getClientRects().length > 0);
  const words = squash(body.innerText).length;
  if (!heads.length && words > 400)
    out.push(
      raw(win, 'heading-none', body, {
        measured: `${words} characters of text and no heading`,
        limit: 'one heading at the least',
        fix: 'Mark the title as <h1> and each part with <h2>.',
        group: 'page',
      }),
    );
  let before = 0;
  for (const h of heads) {
    if (!squash(h.textContent) && !name(win, h))
      out.push(raw(win, 'heading-empty', h, { measured: 'a heading with nothing in it', limit: 'words', fix: 'Remove it, or put its words in.' }));
    const level = Number(h.getAttribute('aria-level') ?? tag(h)[1]) || 2;
    if (before && level > before + 1)
      out.push(
        raw(win, 'heading-skip', h, {
          measured: `level ${level} straight after level ${before}`,
          limit: `level ${before + 1}`,
          fix: `Make this an <h${before + 1}> and set its size in CSS.`,
        }),
      );
    before = level;
  }
  if (heads.length && !heads.some((h) => (Number(h.getAttribute('aria-level')) || Number(tag(h)[1])) === 1))
    out.push(
      raw(win, 'heading-first', heads[0]!, {
        measured: `${heads.length} ${heads.length === 1 ? 'heading' : 'headings'}, none of level 1`,
        limit: 'one <h1> that says what the page is',
        fix: 'Make the title of the page the <h1>.',
        group: 'page',
      }),
    );
  const mains = all.filter((e) => role(e) === 'main' && !silent(win, e));
  if (!mains.length && words > 400)
    out.push(
      raw(win, 'main-missing', body, {
        measured: 'no <main>',
        limit: 'one',
        fix: 'Put the content of the page in <main>, so people can jump to it.',
        group: 'page',
      }),
    );

  for (const el of all) {
    const t = tag(el);
    if ((t === 'dt' || t === 'dd') && !within(el, (e) => tag(e) === 'dl') && seen(win, el))
      out.push(
        raw(win, 'list-shape', el, {
          measured: `<${t}> outside <dl>`,
          limit: '<dt> and <dd> inside <dl>',
          fix: 'Put the terms and their descriptions in a <dl>.',
          group: 'dl',
        }),
      );
    if (['p', 'div', 'span', 'strong', 'b', 'font'].includes(t) && seen(win, el)) {
      const text = squash((el as HTMLElement).innerText);
      const block = within(el, (e) => !css(win, e).display.startsWith('inline'))!;
      const next = block.nextElementSibling;
      const inside = within(
        el,
        (e) =>
          [
            'a',
            'button',
            'li',
            'td',
            'th',
            'label',
            'figure',
            'figcaption',
            'nav',
            'header',
            'footer',
            'dt',
            'dd',
            'legend',
            'summary',
            'form',
            'blockquote',
          ].includes(tag(e)) ||
          /^h[1-6]$/.test(tag(e)) ||
          isControl(e),
      );
      if (
        ownText(el) === text &&
        text.length > 2 &&
        text.length < 80 &&
        !/[.,;:!]$/.test(text) &&
        !inside &&
        next &&
        seen(win, next) &&
        ['p', 'ul', 'ol', 'div'].includes(tag(next)) &&
        squash((block as HTMLElement).innerText) === text
      ) {
        const a = css(win, el);
        const follow = squash((next as HTMLElement).innerText);
        const deep = tag(next) === 'div' ? (next.querySelector('p') ?? next) : next;
        const b = css(win, deep);
        const bigger = Number.parseFloat(a.fontSize) / Number.parseFloat(b.fontSize);
        const bolder = Number(a.fontWeight) >= 600 && Number(b.fontWeight) < 600;
        if (follow.length > 60 && (bigger >= 1.2 || (bolder && bigger >= 1)))
          out.push(
            raw(win, 'heading-fake', el, {
              measured: `${bolder ? 'bold' : `${Math.round(bigger * 100)}% of the text size`}, above ${follow.length} characters of text, in a <${tag(block)}>`,
              limit: 'a heading element',
              fix: `Make “${cut(text, 40)}” a heading of the right level.`,
            }),
          );
      }
    }
    if (
      t === 'li' &&
      !['ul', 'ol', 'menu'].includes(tag(up(el) ?? el)) &&
      up(el)?.getAttribute('role') !== 'list' &&
      !up(el)?.shadowRoot &&
      seen(win, el) &&
      !el.hasAttribute('role')
    )
      out.push(
        raw(win, 'list-shape', el, {
          measured: `<li> inside <${tag(up(el) ?? el)}>`,
          limit: '<li> inside <ul> or <ol>',
          fix: 'Put the items in a <ul> or <ol>.',
          group: 'li',
        }),
      );
    if ((t === 'ul' || t === 'ol') && !el.hasAttribute('role') && !silent(win, el)) {
      const odd = Array.from(el.children).find((c) => !['li', 'script', 'template'].includes(tag(c)));
      if (odd)
        out.push(
          raw(win, 'list-shape', odd, { measured: `<${tag(odd)}> straight inside <${t}>`, limit: 'only <li>', fix: `Put it inside an <li>.`, group: 'child' }),
        );
    }
    if (!['li', 'pre', 'code', 'textarea', 'option', 'button', 'a'].includes(t) && seen(win, el) && ownText(el)) {
      const mark = /^\s*([•·‣▪●○*–—-]|\(?\d{1,2}[.)])\s+\S/;
      const lines = ((el as HTMLElement).innerText ?? '').split('\n').filter((l) => l.trim());
      const peers = Array.from(up(el)?.children ?? []).filter((p) => tag(p) === t && mark.test((p as HTMLElement).innerText ?? ''));
      const n = Math.max(lines.filter((l) => mark.test(l)).length, peers[0] === el ? peers.length : 0);
      if (n >= 3)
        out.push(
          raw(win, 'list-shape', el, {
            measured: `${n} lines start with a typed mark like “${lines[0]!.trim().slice(0, 2)}”`,
            limit: '<ul> or <ol>',
            fix: 'Make each line an <li> and let the list draw the marks.',
            group: 'typed',
          }),
        );
    }
    if (t === 'table' && !decorative(el) && seen(win, el)) {
      const rows = Array.from((el as HTMLTableElement).rows);
      const cells = rows.flatMap((r) => Array.from(r.cells));
      const layout =
        el.querySelector('table,form,h1,h2,h3,nav') || within(up(el) ?? el, (e) => tag(e) === 'table') || cells.some((c) => squash(c.innerText).length > 200);
      const heads = el.querySelector('th,[role=columnheader],[role=rowheader]');
      if (!layout && !heads && rows.length >= 2 && rows.every((r) => r.cells.length >= 2))
        out.push(
          raw(win, 'table-heads', el, {
            measured: `${rows.length} rows, ${rows[0]!.cells.length} columns, no <th>`,
            limit: 'a <th> for each column or row',
            fix: 'Turn the first row into <th scope="col">.',
          }),
        );
    }
    if (seen(win, el) && ownText(el)) {
      const spaced = /(?:^|\s)((?:\p{L} ){4,}\p{L})(?=\s|$)/u.exec((el as HTMLElement).innerText ?? '');
      if (spaced)
        out.push(
          raw(win, 'spaced-letters', el, {
            measured: `“${cut(spaced[1]!, 40)}”`,
            limit: 'a word written as a word',
            fix: `Write “${cut(spaced[1]!.replace(/ /g, ''), 40)}” and use letter-spacing.`,
          }),
        );
    }
    for (const side of ['::before', '::after']) {
      const c = win.getComputedStyle(el, side).content;
      // With a second string after a slash, the page has said what a screen reader should get.
      if (!c.startsWith('"') || c.includes('" / "') || !seen(win, el)) continue;
      const said = squash(c.slice(1, c.lastIndexOf('"')));
      if (
        /\p{L}{3}/u.test(said) &&
        win.getComputedStyle(el, side).display !== 'none' &&
        // A tooltip that waits for the mouse is not on the page yet.
        win.getComputedStyle(el, side).opacity !== '0' &&
        !/icon|symbol|material|awesome/i.test(win.getComputedStyle(el, side).fontFamily)
      )
        out.push(
          raw(win, 'css-words', el, {
            measured: `“${cut(said, 50)}” in ${side}`,
            limit: 'words in the HTML',
            fix: 'Move the words into the page.',
            group: said,
            ...alike(el),
          }),
        );
    }
  }
  return out;
}

function language(win: Win, all: Element[]): Raw[] {
  const doc = win.document;
  const html = doc.documentElement;
  const lang = squash(html.getAttribute('lang') ?? html.getAttribute('xml:lang')).toLowerCase();
  const out: Raw[] = [];
  const page = (rule: string, measured: string, limit: string, fix: string) => out.push(raw(win, rule, html, { measured, limit, fix, group: 'page' }));
  const text = squash(doc.body.innerText).slice(0, 4000);
  const is = guess(text);
  if (!lang) page('lang-missing', 'no lang on <html>', 'a language code', `Add lang="${is?.codes[0] ?? 'en'}" to <html>.`);
  else if (!/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(lang) || !known(lang))
    page('lang-missing', `lang="${cut(lang, 20)}", which is no language`, 'a language code', `Use lang="${is?.codes[0] ?? 'en'}".`);
  else if (is && !is.codes.includes(lang.split('-')[0]!) && text.length > 60)
    page('lang-wrong', `lang="${lang}", and ${is.why}`, 'the language of the text', `Use lang="${is.codes[0]}".`);
  for (const el of all) {
    const own = squash(el.getAttribute('lang')).toLowerCase();
    if (own && el !== html && (!/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(own) || !known(own)))
      out.push(
        raw(win, 'lang-part', el, {
          measured: `lang="${cut(own, 20)}", which is no language`,
          limit: 'a language code',
          fix: 'Use the code of the language, for example lang="fr".',
          group: own,
        }),
      );
    if (!lang || !ownText(el) || !seen(win, el)) continue;
    const block = squash((el as HTMLElement).innerText);
    const g = guess(block);
    if (!g || block === text) continue;
    const near = (within(el, (e) => e.hasAttribute('lang'))?.getAttribute('lang') ?? lang).toLowerCase().split('-')[0]!;
    if (g.codes.includes(near) || (is && g.codes[0] === is.codes[0])) continue;
    // A language menu lists languages in their own names. They should be marked, and mostly are links with hreflang.
    if (within(el, (e) => e.hasAttribute('hreflang') || e.getAttribute('translate') === 'no')) continue;
    out.push(
      raw(win, 'lang-part', el, {
        measured: `marked “${near}”, and ${g.why}`,
        limit: 'its own lang',
        fix: `Add lang="${g.codes[0]}" to this <${tag(el)}>.`,
        group: `${near} ${g.codes[0]}`,
      }),
    );
  }
  const title = squash(doc.title);
  if (!title || /^(untitled( document| page)?|document|page|title|new page|home|index|test|website|react app|vite app)$/i.test(title))
    page(
      'title-missing',
      title ? `the title is “${cut(title, 40)}”` : 'no title',
      'the name of this page',
      'Write <title> with the name of the page, then the name of the site.',
    );
  return out;
}
const TWO =
  ' aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg sh si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu iw in ji ';
/** Two letters have to be in ISO 639-1. Three-letter codes are taken at their word: there are thousands. */
const known = (code: string) => {
  const base = code.split('-')[0]!;
  return base.length === 3 || TWO.includes(` ${base} `);
};

function documentWide(win: Win, all: Element[]): Raw[] {
  const out: Raw[] = [];
  const doc = win.document;
  for (const m of doc.querySelectorAll('meta')) {
    const c = squash(m.getAttribute('content')).toLowerCase();
    if (m.getAttribute('name')?.toLowerCase() === 'viewport') {
      const max = /maximum-scale\s*=\s*([\d.]+)/.exec(c);
      if (/user-scalable\s*=\s*(no|0)\b/.test(c) || (max && Number(max[1]) < 2))
        out.push(
          raw(win, 'zoom-blocked', m, {
            measured: cut(c, 80),
            limit: 'zoom to 200% at the least',
            fix: 'Remove user-scalable and maximum-scale.',
            group: 'page',
          }),
        );
    }
    if (m.getAttribute('http-equiv')?.toLowerCase() === 'refresh') {
      const s = Number.parseFloat(c);
      if (s > 0 && s < 72_000)
        out.push(
          raw(win, 'refresh', m, {
            measured: `after ${s} seconds`,
            limit: 'only when the person asks',
            fix: /url/.test(c) ? 'Redirect on the server.' : 'Offer a button that reloads.',
            group: 'page',
          }),
        );
    }
  }
  for (const el of all) {
    const t = tag(el);
    if (t !== 'video' && t !== 'audio') continue;
    const m = el as HTMLMediaElement;
    if (m.autoplay && !m.muted && (!(m.duration <= 3) || m.loop))
      out.push(
        raw(win, 'autoplay', el, { measured: `<${t} autoplay>, not muted`, limit: 'silent until asked', fix: 'Remove autoplay, or add muted and controls.' }),
      );
    const talks = t === 'video' && !(m.muted && m.autoplay);
    if (talks && !Array.from(el.querySelectorAll('track')).some((k) => ['captions', 'subtitles'].includes((k as HTMLTrackElement).kind)))
      out.push(
        raw(win, 'captions', el, {
          measured: 'no <track kind="captions">',
          limit: 'one',
          fix: 'Add a captions file. If the words are drawn into the picture, or it has no sound, nothing is needed.',
          note: 'We cannot hear the video or see words drawn into it.',
        }),
      );
  }
  return out;
}

export function access(win: Win): Raw[] {
  const all = walk(win.document);
  return [...images(win, all), ...controls(win, all), ...groups(win, all), ...structure(win, all), ...language(win, all), ...documentWide(win, all)];
}
