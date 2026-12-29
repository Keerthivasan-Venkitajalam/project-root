// Whether the words fit what they stand for. Only with a model. First the model says what the thing is without
// seeing the words that were written for it. Then it is asked, twice and in two ways, whether those words fit what
// it said. Even two sure noes are not a finding: on pages known to be good a small model was wrong about this more
// often than right. They are handed over as doubts, to look at. The one finding from a model is words drawn inside
// a picture, which can be checked against the words it quotes.

import type { Board } from '../board.ts';
import { clean } from '../clean.ts';
import type { Judge } from '../judge.ts';
import type { Claim } from '../page/meaning.ts';
import type { Pixels, Stage } from '../stage/types.ts';
import type { Raw } from '../types.ts';

/** How many doubts are handed over. */
const DOUBTS = 8;
/** How sure a yes or a no has to be. */
export const SURE = 0.8;

interface Test {
  /** Asked without the written words: what is this thing? */
  what: (c: Claim) => string;
  /** Yes means the words are fine. */
  fits: (words: string, own: string) => [string, string];
}

const match = (words: string, own: string, shows: string) => `${shows}: “${own}”\nDoes “${words}” match it?`;
const subject = (words: string, own: string, noun: string): [string, string] => [
  `The subject of ${noun} is: “${own}”\nWould “${words}” be a sensible heading for it?`,
  match(words, own, 'The subject is'),
];

export const TESTS: Record<Claim['kind'], Test> = {
  picture: {
    what: () => 'Say what this picture shows in one sentence.',
    fits: (words, own) => [
      `A picture is described like this: “${own}”\nCould “${words}” be a short caption of that same picture?`,
      match(words, own, 'The picture shows'),
    ],
  },
  heading: {
    what: (c) => `Name the subject of this text in at most five words, and nothing else:\n${c.about}`,
    fits: (words, own) => subject(words, own, 'a section of a page'),
  },
  title: {
    what: (c) => `Name the subject of this web page in at most six words, and nothing else:\n${c.about}`,
    fits: (words, own) => subject(words, own, 'a web page'),
  },
  label: {
    what: (c) => `A form field has this code: ${c.about}\nIn at most four words, and nothing else: what does a person enter in it?`,
    fits: (words, own) => [`A form field takes: “${own}”\nWould “${words}” be a sensible label for it?`, match(words, own, 'The field takes')],
  },
};

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [];

/** Words drawn inside a picture that nobody who cannot see it will get. */
async function written(j: Judge, c: Claim, picture: Pixels): Promise<Raw | null> {
  const text = await j.yes(
    'Is this picture mostly written text, such as a sentence, a notice, a price or a heading drawn as an image? A logo or a brand name does not count.',
    picture,
  );
  if (text === null || text < SURE) return null;
  const said = clean(await j.say('Copy the words written in this picture, exactly, and nothing else.', picture));
  const seenWords = words(said);
  if (seenWords.length < 3) return null;
  const given = new Set(words(`${c.words} ${c.about}`));
  if (seenWords.filter((w) => given.has(w)).length / seenWords.length >= 0.7) return null;
  return {
    rule: 'image-text',
    place: c.place,
    measured: `the picture says “${said.slice(0, 90)}” and its description ${c.words ? `says “${c.words.slice(0, 60)}”` : 'is empty'}`,
    limit: 'words as text, or all of them in the description',
    fix: 'Use real text styled with CSS, or put every word into the alt text.',
    group: c.place.selector,
  };
}

export async function meaning(stage: Stage, board: Board, j: Judge): Promise<void> {
  const claims = await stage.at({}, (p) => p.probe('meanings'));
  const raws: Raw[] = [];
  const doubts: { c: Claim; own: string }[] = [];
  let unsure = 0;
  let asked = 0;
  for (const c of claims) {
    let picture: Pixels | undefined;
    if (c.kind === 'picture') {
      // The picture is taken with the page held, and the model is asked with the page let go.
      picture = await stage.at({}, async (p) => {
        const at = p.view ? await p.probe('bring', c.place.selector) : null;
        return at && p.view ? await p.view(at.box) : undefined;
      });
      if (!picture || picture.w < 16 || picture.h < 16) continue;
      const text = await written(j, c, picture);
      if (text) raws.push(text);
      if (!c.words || text) continue;
    }
    const t = TESTS[c.kind as keyof typeof TESTS];
    asked++;
    const own = clean(await j.say(t.what(c), picture))
      .replace(/^["“']|["”'.]+$/g, '')
      .slice(0, 200);
    if (!own) {
      unsure++;
      continue;
    }
    const [first, second] = t.fits(c.words, own);
    const one = await j.yes(first);
    if (one === null || one > 1 - SURE) {
      if (one === null || one < 0.5) unsure++;
      continue;
    }
    const two = await j.yes(second);
    if (two === null || two > 1 - SURE) {
      unsure++;
      continue;
    }
    doubts.push({ c, own });
  }
  board.pin('accessibility', raws);
  board.note('accessibility', `whether ${asked} descriptions, headings, titles and labels fit, as judged by ${j.model} on this computer`);
  for (const { c, own } of doubts.slice(0, DOUBTS))
    board.leave(
      'accessibility',
      `Worth a look: does “${c.words.slice(0, 60)}” fit ${c.kind === 'title' ? 'the page' : c.place.selector}?`,
      `${j.model}, not shown those words, called it “${own.slice(0, 90)}”. It is often wrong about this, so nothing is counted.`,
    );
  if (unsure) board.leave('accessibility', `${unsure} of those ${asked}`, `${j.model} was not sure enough either way, so nothing is claimed.`);
}
