import { contrast } from '../colour.ts';
import { drawn, needs, readClose, unreadable } from '../contrast.ts';
import type { Raw } from '../types.ts';
import { lowContrast, type Reviewer } from './shared.ts';

import { meaning } from './meaning.ts';

export const accessibility: Reviewer = {
  id: 'accessibility',
  name: 'Accessibility',
  about: 'Compares what is drawn with what a screen reader is told',
  async review(stage, board) {
    board.pin('accessibility', await stage.at({}, (p) => p.probe('access')));
    const raws: Raw[] = [];
    await stage.at({}, async (p) => {
      const texts = await p.probe('texts');
      const unsure = texts.filter((t) => !t.under);
      for (const t of texts) {
        if (!t.under) continue;
        const front = drawn(t, t.under);
        const c = contrast(front, t.under);
        if (c < needs(t)) raws.push(lowContrast(t, c, front, t.under, ''));
      }
      if (unsure.length && p.view) {
        const near = unsure.filter((t) => !unreadable(t)).slice(0, 150);
        const read = await readClose(p, near);
        for (const [t, r] of read) if (r.low < needs(t)) raws.push(lowContrast(t, r.low, r.front, r.behind, ', from pixels'));
        const lost = unsure.length - read.size;
        if (lost)
          board.leave(
            'accessibility',
            `The contrast of ${lost} ${lost === 1 ? 'piece' : 'pieces'} of text`,
            'Its own colour comes from a picture, a gradient or a filter, something lies over it, or there were more than 150 to look at one by one.',
          );
      } else if (unsure.length)
        board.leave(
          'accessibility',
          `The contrast of ${unsure.length} ${unsure.length === 1 ? 'piece' : 'pieces'} of text`,
          `${unsure[0]!.why[0]!.toUpperCase()}${unsure[0]!.why.slice(1)}. The command line reads the pixels; a web page cannot.`,
        );
      board.note('accessibility', `contrast of ${texts.length} pieces of text${unsure.length ? `, ${unsure.length} of them from pixels` : ''}`);
    });
    board.pin('accessibility', raws);
    const looks = await stage.at({}, (p) => p.probe('focusLooks'));
    board.pin(
      'accessibility',
      looks
        .filter((l) => l.same)
        .map((l) => ({
          rule: 'focus-unseen',
          place: l.place,
          measured: 'nothing in its style changes when it takes focus',
          limit: 'a change you can see',
          fix: 'Add :focus-visible { outline: 3px solid; outline-offset: 2px } and do not remove outlines.',
          group: 'page',
        })),
    );
    board.note('accessibility', `names, headings, landmarks, language, tables, lists, and the focus style of ${looks.length} controls`);
    if (!board.judge)
      board.leave(
        'accessibility',
        'Whether descriptions and labels are true',
        stage.how === 'browser'
          ? 'It can tell that alt text exists and is not a file name. To ask whether it fits, run it with --model.'
          : 'It can tell that alt text exists and is not a file name. Whether it fits the picture takes a person.',
      );
    else
      try {
        await meaning(stage, board, board.judge);
      } catch (e) {
        board.leave('accessibility', 'Whether descriptions and labels are true', `The model did not answer: ${(e as Error).message.split('\n')[0]}`, true);
      }
  },
  answers: {
    async 'mouse-only'(stage, f) {
      const said = await stage.at({}, async (p) => (p.spoken ? { is: await p.spoken(f.places[0]!.selector) } : null));
      if (!said) return null;
      const known = ['button', 'link', 'checkbox', 'switch', 'tab', 'menuitem', 'radio'].includes(said.is?.role ?? '');
      return known
        ? null
        : {
            verdict: 'confirms',
            how: 'asked the browser what a screen reader is told',
            measured: said.is?.role && said.is.role !== 'generic' ? `role “${said.is.role}”, not a control` : 'no role at all',
          };
    },
    async 'heading-fake'(stage, f) {
      const said = await stage.at({}, async (p) => (p.spoken ? await p.spoken(f.places[0]!.selector) : null));
      return said?.role === 'heading' ? { verdict: 'objects', how: 'asked the browser', measured: 'it is a heading' } : null;
    },
  },
};
