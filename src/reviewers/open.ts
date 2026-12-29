// Opens what can safely be opened, with real key presses and a real mouse, and measures what happens. Only on request:
// it presses buttons, which the rest of the review never does. The presses happen on a copy of the page, which is
// thrown away as soon as one leaves a dialog or a message behind.

import type { Board } from '../board.ts';
import type { Held, Stage } from '../stage/types.ts';
import type { Place, Raw } from '../types.ts';

/** How long a message has to stay. Our own limit. */
const READ = 5000;
/** No new button is started after this long. A slow page takes its time for every copy. */
const BUDGET = 90_000;

type Hands = Required<Pick<Held, 'press' | 'hover' | 'wait'>> & Held;
const handy = (p: Held): p is Hands => Boolean(p.press && p.hover && p.wait);

const raw = (rule: string, place: Place, measured: string, limit: string, fix: string): Raw => ({ rule, place, measured, limit, fix, group: place.selector });

/** Presses one button and, if a dialog or a message follows, tries it. */
async function button(p: Hands, b: Place): Promise<{ raws: Raw[]; opened: boolean; used: boolean }> {
  const raws: Raw[] = [];
  const before = new Set((await p.probe('dialogs')).map((d) => d.place.selector));
  await p.probe('watch');
  if (!(await p.probe('focusOn', b.selector))) return { raws, opened: false, used: false };
  await p.press('Enter');
  await p.wait(400);
  const d = (await p.probe('dialogs')).find((x) => !before.has(x.place.selector));
  const words = `“${b.text.slice(0, 40)}”`;
  if (d?.modal) {
    const at = d.place.selector;
    if ((await p.probe('focusAt', at)) !== 'inside')
      raws.push(
        raw(
          'dialog-focus',
          d.place,
          `after Enter on ${words}, focus is not inside it`,
          'focus moves into the dialog',
          'Focus the first control, or the dialog itself, when it opens.',
        ),
      );
    else
      for (let i = 1; i <= 8; i++) {
        await p.press('Tab');
        if ((await p.probe('focusAt', at)) !== 'outside') continue;
        raws.push(
          raw(
            'dialog-leak',
            d.place,
            `press ${i} of Tab reaches the page behind it`,
            'Tab stays inside until it is closed',
            'Use <dialog> with showModal(), or make the rest of the page inert.',
          ),
        );
        break;
      }
    await p.press('Escape');
    await p.wait(300);
    if ((await p.probe('dialogs')).some((x) => x.place.selector === at))
      raws.push(raw('dialog-escape', d.place, 'still open after Escape', 'Escape closes it', 'Close on the Escape key, as <dialog> does by itself.'));
    else if ((await p.probe('focusAt', b.selector)) !== 'inside')
      raws.push(
        raw(
          'dialog-return',
          b,
          `after Escape, focus does not come back to ${words}`,
          'focus returns to the button that opened it',
          'Remember the button, and focus it when the dialog closes.',
        ),
      );
  }
  for (let waited = 0; waited < READ && (await p.probe('messages')).here; waited += 250) await p.wait(250);
  for (const m of (await p.probe('messages')).gone)
    if (m.ms >= 300 && m.ms < READ)
      raws.push(
        raw(
          'message-gone',
          m.place,
          `shown for ${(m.ms / 1000).toFixed(1)} s after Enter on ${words}`,
          `at least ${READ / 1000} s, or until it is closed`,
          'Keep it until the person closes it, or pause it on hover and focus.',
        ),
      );
  const said = await p.probe('messages');
  return { raws, opened: Boolean(d), used: Boolean(d) || said.here > 0 || said.gone.length > 0 };
}

/** Menus that a mouse opens: whether the keyboard can open them too. */
async function menus(p: Hands): Promise<{ raws: Raw[]; tried: number }> {
  const raws: Raw[] = [];
  let tried = 0;
  for (const m of await p.probe('menus')) {
    await p.hover(null);
    await p.probe('start');
    await p.hover(m.trigger.selector);
    await p.wait(200);
    const byMouse = await p.probe('shownIn', m.list);
    await p.hover(null);
    await p.wait(200);
    if (!byMouse || (await p.probe('shownIn', m.list))) continue;
    tried++;
    let open = 0;
    const kind = await p.probe('focusTrigger', m.trigger.selector, m.list);
    if (kind) {
      open = await p.probe('shownIn', m.list);
      // Enter on a link follows it, which opens no menu.
      for (const key of kind === 'link' ? ['ArrowDown'] : ['Enter', 'ArrowDown']) {
        if (open) break;
        await p.press(key);
        await p.wait(200);
        open = await p.probe('shownIn', m.list);
      }
    }
    if (!open)
      raws.push(
        raw(
          'hover-only',
          m.trigger,
          `a mouse shows ${byMouse} controls here; the keyboard shows none`,
          'the keyboard opens it too',
          'Open it from a <button> with aria-expanded, or show it on :focus-within as well.',
        ),
      );
  }
  return { raws, tried };
}

/** Sends one form with nothing filled in, which the guard stops at the door, and listens for the answer. */
async function form(p: Hands, f: { form: string; button: Place }): Promise<Raw[]> {
  await p.probe('reading', f.form);
  if (!(await p.probe('focusOn', f.button.selector))) return [];
  await p.press('Enter');
  await p.wait(500);
  return (await p.probe('unheard', f.form)).map((m) =>
    raw(
      'error-silent',
      m,
      `“${m.text.slice(0, 60)}” appears after sending an empty form, is tied to no field, is no live region and focus does not go to it`,
      'the person is told, by focus, by the field’s description or by role="alert"',
      'Point the field at the message with aria-describedby and move focus to the first wrong field, or give the message role="alert".',
    ),
  );
}

export async function open(stage: Stage, board: Board): Promise<void> {
  const again = stage.again?.bind(stage);
  if (!again) return;
  const list = await stage.at({}, (p) => p.probe('openers'));
  const until = performance.now() + BUDGET;
  let copy: Stage | null = null;
  let pressed = 0;
  let opened = 0;
  try {
    for (const b of list) {
      if (performance.now() > until) break;
      copy ??= await again();
      const out = await copy.at({}, async (p) => (handy(p) ? button(p, b) : null));
      if (!out) break;
      pressed++;
      if (out.opened) opened++;
      board.pin('persona', out.raws);
      if (out.used) {
        await copy.close();
        copy = null;
      }
    }
    let sent = 0;
    for (const f of await stage.at({}, (p) => p.probe('forms'))) {
      if (performance.now() > until) break;
      copy ??= await again();
      const raws = await copy.at({}, async (p) => (handy(p) ? form(p, f) : null));
      if (!raws) break;
      sent++;
      board.pin('persona', raws);
      await copy.close();
      copy = null;
    }
    if (sent) board.note('persona', `${sent} empty ${sent === 1 ? 'form' : 'forms'} tried, with nothing let out`);
    copy ??= await again();
    const out = await copy.at({}, async (p) => (handy(p) ? menus(p) : null));
    if (out) board.pin('persona', out.raws);
    board.note(
      'persona',
      `${pressed} safe ${pressed === 1 ? 'button' : 'buttons'} pressed, ${opened} of them opening a dialog, and ${out?.tried ?? 0} mouse menus tried with the keyboard`,
    );
    if (pressed < list.length)
      board.leave('persona', `${list.length - pressed} more buttons`, 'The page is slow to open, and this step stops after 90 seconds.');
  } finally {
    await copy?.close();
  }
}
