// The words, when each sentence is on, and when each pencil stroke is drawn. Picture, sound and captions all read this.
// To put a voice on it, give each line cut: [take, from, to] in seconds of voice/<take>.mp3 and its length follows.
export const FPS = 30;
export const LINES = [
  { id: 'open', long: 3.8, text: 'Seven pages. One website. They all look finished.' },
  { id: 'walk', long: 3.6, text: 'Critwall pins each one up, and four reviewers walk over.' },
  { id: 'four', long: 7.2, text: 'One measures what you see. One follows the way through. One listens like a screen reader. One puts the mouse away.' },
  { id: 'in', long: 3.0, text: 'On the terminal page, Tab goes in.' },
  { id: 'out', long: 4.4, text: 'It does not come out. Shift and Tab will not do it either.' },
  { id: 'grey', long: 5.2, text: 'This small grey is 4.42 to 1. It needs 4.5.' },
  { id: 'name', long: 7.6, text: 'This button shows “cd about”. Its name is “About page”. Say what you see, and voice control may not find it.' },
  { id: 'zoom', long: 3.6, text: 'Six of the seven pages tell a phone not to zoom.' },
  { id: 'every', long: 5.2, text: 'Every mark says what was measured, what the limit is, and what to change.' },
  { id: 'taste', long: 3.8, text: 'Whether it looks good is not measured. That part is still yours.' },
  { id: 'end', long: 6.0, text: 'Critwall. One command, in the browser you already have.' },
];
export const T = {};
let at = 0.5;
for (const l of LINES) {
  const long = l.cut ? l.cut[2] - l.cut[1] : l.long;
  T[l.id] = { from: at, to: at + long };
  at += long + 0.45;
}
export const END = at + 1.2;

/** A moment inside a line: 0 is its start, 1 its end. */
export const in_ = (id, part) => T[id].from + (T[id].to - T[id].from) * part;
/** Every stroke of pencil: when, how long, and which reviewer. The film draws them and the sound scratches them. */
export const STROKES = [
  { id: 'look', at: in_('four', 0.02), long: 1.0, who: 'aesthetic' },
  { id: 'flow', at: in_('four', 0.27), long: 1.0, who: 'flow' },
  { id: 'hear', at: in_('four', 0.52), long: 1.0, who: 'access' },
  { id: 'keys', at: in_('four', 0.77), long: 1.0, who: 'persona' },
  { id: 'box', at: in_('in', 0.45), long: 0.9, who: 'persona' },
  { id: 'loop', at: in_('out', 0.05), long: 2.4, who: 'persona' },
  { id: 'ring', at: in_('grey', 0.08), long: 1.1, who: 'access' },
  { id: 'shows', at: in_('name', 0.06), long: 0.9, who: 'access' },
  { id: 'called', at: in_('name', 0.34), long: 0.9, who: 'access' },
  { id: 'cross', at: in_('zoom', 0.35), long: 1.0, who: 'persona' },
];
