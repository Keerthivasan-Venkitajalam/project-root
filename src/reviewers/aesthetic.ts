import { hex, ratio } from '../colour.ts';
import { drawn, needs } from '../contrast.ts';
import { contrast } from '../colour.ts';
import { PHONE } from '../stage/types.ts';
import { once, type Reviewer } from './shared.ts';

export const aesthetic: Reviewer = {
  id: 'aesthetic',
  name: 'Aesthetic',
  about: 'Counts sizes, fonts, colours, gaps and edges, and points at the odd one out',
  async review(stage, board) {
    board.pin('aesthetic', await stage.at({}, (p) => p.probe('look')));
    board.note('aesthetic', 'text sizes and families, colours closer than the eye can tell, gaps and edges between neighbours, line length and line height');
    board.leave('aesthetic', 'Whether it looks good', 'That is taste. This reviewer reports counts and outliers.');
  },
  answers: {
    // The accessibility reviewer reads pixels only when it must; this one goes back to the stylesheet's colours.
    async contrast(stage, f) {
      const place = f.places[0]!;
      const t = (await once(stage, 'texts', () => stage.at({}, (p) => p.probe('texts')))).find((x) => x.place.selector === place.selector);
      if (!t?.under || !f.measured.includes('from pixels')) return null;
      const front = drawn(t, t.under);
      const c = contrast(front, t.under);
      return c < needs(t)
        ? { verdict: 'confirms', how: 'worked it out from the stylesheet', measured: `${ratio(c)}:1, ${hex(front)} on ${hex(t.under)}` }
        : null;
    },
    async 'actions-compete'(stage, f) {
      const again = await once(stage, 'flow on a phone', () => stage.at(PHONE, (p) => p.probe('flow')));
      const same = again.raws.find((r) => r.rule === 'actions-compete' && r.place.selector === f.places[0]!.selector);
      return same ? { verdict: 'confirms', how: 'weighed them again at phone width', measured: same.measured } : null;
    },
    async 'sideways-scroll'(stage, f) {
      if (f.measured.startsWith('lines')) return null;
      const at = await once(stage, 'reflow at 360', () => stage.at({ width: 360, height: 640 }, (p) => p.probe('reflow')));
      return at.page > at.window + 1 ? { verdict: 'confirms', how: 'tried a 360 px phone as well', measured: `${at.page} px wide in ${at.window} px` } : null;
    },
  },
};
