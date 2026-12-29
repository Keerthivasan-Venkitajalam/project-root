// What is said, and how long each scene takes. The music has 96 beats a minute, so four beats are 2.5 seconds, and every scene is a number of those.
// With a recorded voice, `cut` says where in the file a line is. Every scene keeps its own time.
export const FPS = 30, BAR = 2.5;
export const SCENES = [
  { id: 'page', bars: 5, says: 'This is a very good website. Look at it as long as you like. You will not find much.' },
  { id: 'layers', bars: 5, says: 'But you only see the front of it. Behind that are the words. Where things lead. What things are called. And who can use them.' },
  { id: 'aesthetic', bars: 7, says: 'So critwall sends four reviewers, and each one gets a different light. Aesthetic looks at what you see. It does not ask if it is pretty. It asks if the page keeps its own rules. Two whites, one step apart. Your eye would need two.' },
  { id: 'flow', bars: 7, says: 'Flow wants to get somewhere. It pulls on every link and looks where the thread ends. Deploy now goes to sign up. Further down, deploy now goes somewhere else. Same words. Different door.' },
  { id: 'access', bars: 9, says: 'Accessibility switches the picture off. What is left is what a screen reader gets. Three cards. This one says: Agents. This one says: Sandbox. And this one is a link without a name. It has words. You can see them. They are switched off for everyone who can’t.' },
  { id: 'persona', bars: 12, says: 'Persona is somebody else every time. Somebody without a mouse: a hundred and six stops, and no dead end. Somebody who needs wider letters: and the last line is gone. Somebody in bright sunlight, and a small blue word that misses the limit by four hundredths.' },
  { id: 'compare', bars: 8, says: 'Then they compare notes. Accessibility says: in eight places, nobody can see where the keyboard is. Persona says: I was just there. Look. There is a ring around every one. So eight remarks come off the list.' },
  { id: 'pages', bars: 5, says: 'Then eight more pages. Over all nine, seventy three times, one reviewer talked another one out of it.' },
  { id: 'list', bars: 6, says: 'What is left is nine notes. One stops somebody. Three slow somebody down. Five are worth a look. On a page like this, nine is a compliment.' },
  { id: 'end', bars: 5, says: 'Is it beautiful? You can see that for yourself. Critwall looks at the rest.' },
];
/** Measured, limit and fix, as critwall gave them for vercel.com on 29 December 2026. See research/front.json. */
export const NOTES = {
  aesthetic: ['Two whites', '#fafafa and #ffffff, 1 apart', 'the eye needs 2', 'use one of them'],
  flow: ['One name, two places', '2 links read “Deploy now”', 'one name for one place', 'say what each one starts'],
  access: ['A link with no name', 'no name, only a description', 'a name', 'add an aria-label'],
  spaced: ['Cut off with wider letters', '37 px below the edge', 'all of it in view', 'min-height, not height'],
  badge: ['A little too pale', '4.46 : 1', '4.5 : 1', '#0066d2 gives 4.6 : 1'],
};
let at = 0;
for (const s of SCENES) { s.start = at; s.seconds = s.bars * BAR; at += s.seconds; }
export const LENGTH = at, S = Object.fromEntries(SCENES.map((s) => [s.id, s.start]));
