// The whole list of checks: who makes it, who it is about, what it is held against.
// A limit marked "ours" is a convention we chose, not a standard, and the report says so.

import type { Effort, ReviewerId, Weight } from './types.ts';

export interface Rule {
  by: ReviewerId;
  title: string;
  weight: Weight;
  who: string;
  effort: Effort;
  source: string;
}

const wcag = (n: string, slug: string) => `WCAG 2.2, ${n} https://www.w3.org/WAI/WCAG22/Understanding/${slug}`;
const OURS = 'Our own limit, not a standard';
const reader = 'people who listen to the page';
const everyone = 'everyone';
const low = 'people with low vision, anyone in sunlight';
const keys = 'people who use the keyboard';

const r = (by: ReviewerId, title: string, weight: Weight, who: string, effort: Effort, source: string): Rule => ({ by, title, weight, who, effort, source });

export const RULES = {
  // Aesthetic: counts and outliers. Never whether it looks good.
  'type-near': r('aesthetic', 'A text size used once or twice, next to one used everywhere', 'look', everyone, 'small', OURS),
  'type-count': r('aesthetic', 'Many different text sizes', 'look', everyone, 'medium', OURS),
  'family-count': r('aesthetic', 'Many font families', 'look', everyone, 'medium', OURS),
  'colour-near': r('aesthetic', 'Two colours nobody can tell apart', 'look', everyone, 'small', `${OURS}: CIEDE2000 below 2`),
  'gap-odd': r('aesthetic', 'One gap breaks the rhythm of its row', 'look', everyone, 'small', OURS),
  'edge-odd': r('aesthetic', 'An edge that almost lines up', 'look', everyone, 'small', OURS),
  'line-long': r('aesthetic', 'Long lines of text', 'look', 'people who lose their place when reading', 'small', wcag('1.4.8 (AAA)', 'visual-presentation')),
  'lines-tight': r(
    'aesthetic',
    'Lines of text packed closely',
    'look',
    'people who lose their place when reading',
    'small',
    `${OURS}: 1.3. WCAG 1.4.8 (AAA) asks for 1.5`,
  ),
  'text-slow': r('aesthetic', 'A block set in a way that is slow to read', 'look', 'people with dyslexia', 'small', wcag('1.4.8 (AAA)', 'visual-presentation')),
  'text-tiny': r('aesthetic', 'Very small text', 'look', low, 'small', `${OURS}: 12 px`),

  // UX flow
  'actions-compete': r('flow', 'Several buttons ask for the same attention', 'look', everyone, 'medium', `${OURS}: within 15% of the strongest`),
  'action-far': r('flow', 'Many stops before the main action', 'look', keys, 'small', `${OURS}: 20 presses of Tab`),
  'link-dead': r(
    'flow',
    'A link that goes nowhere',
    'slows',
    everyone,
    'small',
    'The HTML standard https://html.spec.whatwg.org/multipage/browsing-the-web.html#scroll-to-fragid',
  ),
  'link-script': r(
    'flow',
    'A link that is really a button',
    'look',
    everyone,
    'small',
    'The HTML standard https://html.spec.whatwg.org/multipage/links.html#links-created-by-a-and-area-elements',
  ),
  'same-words': r('flow', 'The same words lead to different places', 'slows', `${reader}, anyone scanning`, 'small', wcag('2.4.4', 'link-purpose-in-context')),
  'link-vague': r(
    'flow',
    'Link words that say nothing on their own',
    'look',
    `${reader}, anyone scanning`,
    'small',
    wcag('2.4.9 (AAA)', 'link-purpose-link-only'),
  ),
  'danger-alike': r('flow', 'The button that destroys looks like the one beside it', 'look', everyone, 'small', OURS),
  'field-label': r('flow', 'A field with no label to see', 'slows', everyone, 'small', wcag('3.3.2', 'labels-or-instructions')),
  'input-type': r(
    'flow',
    'The phone shows the wrong keyboard',
    'look',
    'people on a phone',
    'small',
    'The HTML standard https://html.spec.whatwg.org/multipage/input.html#states-of-the-type-attribute',
  ),
  autocomplete: r(
    'flow',
    'The browser cannot fill this in',
    'slows',
    'people who find typing or remembering hard',
    'small',
    wcag('1.3.5', 'identify-input-purpose'),
  ),
  'new-window': r(
    'flow',
    'A link opens a new window without saying so',
    'look',
    `${reader}, anyone who uses Back`,
    'small',
    wcag('3.2.5 (AAA)', 'change-on-request'),
  ),
  'form-submit': r('flow', 'A form with no button to send it', 'slows', everyone, 'small', wcag('3.2.2', 'on-input')),

  // Accessibility
  contrast: r('accessibility', 'Text too close in colour to what is behind it', 'slows', low, 'small', wcag('1.4.3', 'contrast-minimum')),
  'image-alt': r('accessibility', 'An image with nothing said about it', 'stops', reader, 'small', wcag('1.1.1', 'non-text-content')),
  'alt-words': r('accessibility', 'An image description that does not describe', 'slows', reader, 'small', wcag('1.1.1', 'non-text-content')),
  'image-text': r(
    'accessibility',
    'Words that exist only inside a picture',
    'slows',
    `${reader}, anyone who zooms in`,
    'medium',
    wcag('1.4.5', 'images-of-text'),
  ),
  'control-name': r('accessibility', 'A control with no name', 'stops', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'field-name': r('accessibility', 'A field with no name', 'stops', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'frame-title': r('accessibility', 'A frame with no title', 'slows', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'label-in-name': r(
    'accessibility',
    'The spoken name leaves out the words on the button',
    'slows',
    'people who control the page by voice',
    'small',
    wcag('2.5.3', 'label-in-name'),
  ),
  'heading-none': r('accessibility', 'No headings', 'slows', reader, 'medium', wcag('1.3.1', 'info-and-relationships')),
  'heading-first': r('accessibility', 'No heading of the first level', 'look', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'heading-skip': r('accessibility', 'A heading level is skipped', 'look', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'heading-empty': r('accessibility', 'An empty heading', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'heading-fake': r('accessibility', 'Text drawn as a heading that is not one', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'main-missing': r('accessibility', 'No main landmark', 'look', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'lang-missing': r('accessibility', 'The page does not say its language', 'slows', reader, 'small', wcag('3.1.1', 'language-of-page')),
  'lang-wrong': r('accessibility', 'The page names a language it is not written in', 'stops', reader, 'small', wcag('3.1.1', 'language-of-page')),
  'lang-part': r('accessibility', 'A passage in another language is not marked', 'slows', reader, 'small', wcag('3.1.2', 'language-of-parts')),
  'title-missing': r('accessibility', 'The page has no title that tells it apart', 'slows', reader, 'small', wcag('2.4.2', 'page-titled')),
  'table-heads': r('accessibility', 'A data table with no header cells', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'list-shape': r('accessibility', 'A list that is not built as one', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'role-unknown': r('accessibility', 'A role that does not exist', 'slows', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'role-state': r('accessibility', 'A control that never says its state', 'stops', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'id-missing': r('accessibility', 'A label that points at nothing', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'id-twice': r('accessibility', 'Two elements share an id that a label uses', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'hidden-focus': r('accessibility', 'A control hidden from screen readers still takes focus', 'stops', reader, 'small', wcag('4.1.2', 'name-role-value')),
  'group-name': r('accessibility', 'A group of choices without its question', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'zoom-blocked': r('accessibility', 'The page does not let you zoom', 'slows', low, 'small', wcag('1.4.4', 'resize-text')),
  refresh: r('accessibility', 'The page reloads or moves on by itself', 'stops', 'people who need more time', 'small', wcag('2.2.1', 'timing-adjustable')),
  autoplay: r('accessibility', 'Sound that starts by itself', 'stops', reader, 'small', wcag('1.4.2', 'audio-control')),
  captions: r('accessibility', 'A video with no caption track', 'slows', 'people who cannot hear it', 'large', wcag('1.2.2', 'captions-prerecorded')),
  'css-words': r('accessibility', 'Words that exist only in the stylesheet', 'slows', reader, 'small', wcag('1.3.1', 'info-and-relationships')),
  'spaced-letters': r('accessibility', 'A word taken apart with spaces', 'slows', reader, 'small', wcag('1.3.2', 'meaningful-sequence')),
  'focus-unseen': r('accessibility', 'Focus that cannot be seen', 'slows', keys, 'small', wcag('2.4.7', 'focus-visible')),

  // Persona: what happened when we used it
  'keyboard-trap': r('persona', 'The keyboard gets stuck', 'stops', keys, 'medium', wcag('2.1.2', 'no-keyboard-trap')),
  'mouse-only': r('persona', 'Works with a mouse only', 'stops', keys, 'small', wcag('2.1.1', 'keyboard')),
  'tab-order': r('persona', 'Tab moves in an order you cannot see', 'slows', keys, 'medium', wcag('2.4.3', 'focus-order')),
  'focus-acts': r('persona', 'Tab alone sets something off', 'stops', keys, 'medium', wcag('3.2.1', 'on-focus')),
  'focus-covered': r('persona', 'The focused control is behind something', 'slows', keys, 'medium', wcag('2.4.11', 'focus-not-obscured-minimum')),
  'dialog-focus': r('persona', 'A dialog opens and the keyboard stays behind', 'stops', keys, 'small', wcag('2.4.3', 'focus-order')),
  'dialog-leak': r('persona', 'Tab leaves an open dialog', 'slows', keys, 'small', wcag('2.4.3', 'focus-order')),
  'dialog-escape': r(
    'persona',
    'Escape does not close a dialog',
    'slows',
    keys,
    'small',
    `${OURS}, following the WAI-ARIA dialog pattern https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/`,
  ),
  'dialog-return': r('persona', 'Closing a dialog loses your place', 'slows', keys, 'small', wcag('2.4.3', 'focus-order')),
  'hover-only': r('persona', 'A menu that only a mouse can open', 'stops', keys, 'medium', wcag('2.1.1', 'keyboard')),
  'message-gone': r(
    'persona',
    'A message that leaves before it can be read',
    'slows',
    'people who read slowly or zoom in',
    'small',
    `${OURS}: 5 seconds. See ${wcag('2.2.1', 'timing-adjustable')}`,
  ),
  'error-silent': r('persona', 'A form error that is only visible', 'stops', reader, 'small', wcag('3.3.1', 'error-identification')),
  'sideways-scroll': r('persona', 'The page scrolls sideways at 400% zoom', 'slows', 'people who zoom in', 'medium', wcag('1.4.10', 'reflow')),
  'cut-at-zoom': r('persona', 'Text is cut off at 400% zoom', 'slows', 'people who zoom in', 'medium', wcag('1.4.10', 'reflow')),
  'cut-when-spaced': r(
    'persona',
    'Text is cut off with wider letter and line spacing',
    'slows',
    'people with dyslexia',
    'medium',
    wcag('1.4.12', 'text-spacing'),
  ),
  'target-small': r(
    'persona',
    'A small target with another one close by',
    'slows',
    'people with one thumb free, or a tremor',
    'small',
    wcag('2.5.8', 'target-size-minimum'),
  ),
  'link-colour-only': r(
    'persona',
    'A link hard to tell from the text around it',
    'slows',
    'people who are colour blind',
    'small',
    wcag('1.4.1', 'use-of-color'),
  ),
  'status-colour-only': r(
    'persona',
    'Marks that differ in colour and nothing else',
    'slows',
    'people who are colour blind, people who listen to the page',
    'small',
    wcag('1.4.1', 'use-of-color'),
  ),
  'sense-words': r(
    'persona',
    'Instructions that need you to see colour or position',
    'slows',
    'people who are colour blind or blind',
    'small',
    wcag('1.3.3', 'sensory-characteristics'),
  ),
  motion: r('persona', 'Movement that does not stop', 'slows', 'people made ill or distracted by motion', 'small', wcag('2.2.2', 'pause-stop-hide')),
} satisfies Record<string, Rule>;

export type RuleId = keyof typeof RULES;
export const RULE_IDS = Object.keys(RULES) as RuleId[];

/** Two reviewers can meet the same fault by different roads. On the same element, the first of a pair takes the second in. */
export const SAME: readonly (readonly [RuleId, RuleId])[] = [
  ['field-name', 'field-label'],
  ['control-name', 'mouse-only'],
  ['type-near', 'text-tiny'],
  ['same-words', 'link-vague'],
];
