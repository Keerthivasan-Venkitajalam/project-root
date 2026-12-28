import { DESK, PHONE, ZOOMED } from '../stage/types.ts';
import { once, type Reviewer } from './shared.ts';

export const flow: Reviewer = {
  id: 'flow',
  name: 'UX flow',
  about: 'Follows the way to the main action: what competes, what is dead, what a form asks',
  async review(stage, board) {
    const facts = await stage.at({}, (p) => p.probe('flow'));
    board.tell('main', facts.main);
    board.pin('flow', facts.raws);
    board.note(
      'flow',
      `the main action (${facts.main ? `“${facts.main.words}”` : 'no filled button in the first view'}), ${facts.stops} controls, links on this page, form labels and types`,
    );
    board.leave(
      'flow',
      board.interact ? 'Where a click leads' : 'What happens after a click',
      board.interact
        ? 'Safe buttons were pressed for dialogs and messages only. Links are not followed and no form is filled in.'
        : 'Nothing was clicked or typed, and no form was sent, because that could change something on the site.',
    );
    board.leave('flow', 'Links to other pages', 'They are not opened. Only links inside this page are followed.');
  },
  answers: {
    async 'target-small'(stage, f) {
      const other = await stage.at(PHONE, (p) => p.probe('bigger', f.places[0]!.selector));
      return other ? { verdict: 'objects', how: 'looked for another way there', measured: `a larger link goes to the same address: ${other}` } : null;
    },
    async 'sideways-scroll'(stage, f) {
      if (f.measured.startsWith('lines')) return null; // a box that scrolls, not the page
      const x = await once(stage, 'push', () => stage.at(ZOOMED, (p) => p.probe('push')));
      return x > 0
        ? { verdict: 'confirms', how: 'pushed the page sideways', measured: `it moved ${x} px` }
        : { verdict: 'objects', how: 'pushed the page sideways', measured: 'it did not move' };
    },
    async 'line-long'(stage, f) {
      const at = await once(stage, 'look at 1024', () => stage.at({ width: 1024, height: DESK.height }, (p) => p.probe('look')));
      const same = at.find((r) => r.rule === 'line-long' && r.place.selector === f.places[0]!.selector);
      return same ? { verdict: 'confirms', how: 'measured again in a 1024 px window', measured: same.measured } : null;
    },
  },
};
