// What is said, and how long each scene takes. With a recorded voice, `cut` says where in the file a line is
// and `seconds` follows from it. Nothing else has to change: every scene keeps its own time.
export const FPS = 30;
export const SCENES = [
  { id: 'dusk', seconds: 9, says: 'A website is a house. And you always come in the same way. Front door. Mouse in hand.' },
  { id: 'four', seconds: 12, says: 'Critwall sends in four strangers. One measures. One finds the way. One listens. And one is a different visitor every time.' },
  { id: 'hall', gag: 7.9, page: 10, says: 'The front page. Five projects, five doors, and not one handle. A mouse gets in. A keyboard gets a wall.' },
  { id: 'home', gag: 5.7, page: 7.2, says: 'Home. Somebody wants to look closer. The magnifying glass is under lock and key.' },
  { id: 'about', gag: 7.4, page: 9.2, says: 'About. The sign says: cd about. So you say: cd about. Nothing. It only answers to: About page.' },
  { id: 'projects', gag: 6.3, page: 10, says: 'Projects. Make the words four times bigger, and the cards stay the size they were. Guess who loses.' },
  { id: 'feats', gag: 7.2, page: 10, says: 'Accomplishments. Eleven links to ten places, and every one says: view details. Of what? Good question.' },
  { id: 'resume', gag: 6.0, page: 8, says: 'Résumé. Something moves. It has never stopped. You can ask it to. It will not.' },
  { id: 'terminal', gag: 10.8, page: 9, says: 'And the terminal. You can Tab your way in. You cannot Tab your way out. Twelve tries. Same room.' },
  { id: 'notes', seconds: 11, says: 'Seven pages, seven rooms. And no opinions. Every note says what was measured, where the limit is, and what to change.' },
  { id: 'limit', seconds: 8, says: 'Is it beautiful? It has no idea. It did check the armchair. The armchair is level.' },
  { id: 'end', seconds: 9, says: 'Critwall. Send in the strangers, before they come on their own.' },
];
/** The note left on each page: what it is called, what was measured, the limit, the fix. All of it from research/ and pages/real/. */
export const NOTES = {
  hall: ['Works by mouse only', '5 cards nobody can Tab to', 'Tab and Enter, like a mouse', 'make each one a <button>'],
  home: ['No zooming allowed', 'user-scalable=no', 'zoom to 200% at least', 'delete it from the viewport'],
  about: ['You call it, it stays shut', '“cd about” is “About page”', 'the name has those words', 'put “cd about” in the name'],
  projects: ['Cut off at 400% zoom', '44 places, up to 45 px gone', 'all of the text in view', 'let the card grow'],
  feats: ['Same words, ten places', '11 links, all “View Details”', 'one name for one place', 'say which details'],
  resume: ['Movement without end', 'runs for ever, asked to or not', '5 seconds, or a way to stop it', 'ask prefers-reduced-motion'],
  terminal: ['Tab cannot get out', '12 presses of Tab, still here', 'Tab leaves, or you’re told how', 'let Tab through'],
};
/** Pages with something to read get more time to scroll, in seconds. Everything after the scrolling moves by as much. */
export const LATE = { hall: 2.1, about: 1.8, projects: 0.9 };
let at = 0;
for (const s of SCENES) { s.page += LATE[s.id] ?? 0; s.seconds ??= s.gag + s.page; s.start = at; at += s.seconds; }
export const LENGTH = at;
