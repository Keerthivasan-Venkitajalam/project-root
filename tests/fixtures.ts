// One planted flaw for each check, and the same page without it. The twin differs only in the flaw.

import type { RuleId } from '../src/rules.ts';

const STYLE = `body{margin:0;font:16px/1.5 Arial,sans-serif;color:#222;background:#fff}
main{padding:16px;max-width:640px}
a{color:#0b57d0}
:focus-visible{outline:3px solid #0b57d0;outline-offset:2px}
.btn{display:inline-block;padding:12px 20px;font:inherit;border:0;background:#0b57d0;color:#fff;text-decoration:none}
.quiet{background:#fff;color:#0b57d0;border:1px solid #0b57d0}
label{display:block;margin-top:16px}input,select,textarea{font:inherit;padding:8px;border:1px solid #666;min-height:24px}`;

export interface Whole {
  title?: string;
  html?: string;
  head?: string;
  css?: string;
}
export const sheet = (body: string, o: Whole = {}) =>
  `<!doctype html><html ${o.html ?? 'lang="en"'}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${o.title ?? 'Rowing club membership'}</title>${o.head ?? ''}<style>${STYLE}${o.css ?? ''}</style></head><body>${body.includes('<main') ? body : `<main><h1>Join the club</h1>${body}</main>`}</body></html>`;

const P = 'The club meets every Tuesday at the boathouse. New members can borrow a boat and an oar for the first three months.';
const LONG = `${P} ${P} ${P} ${P}`;
const DOT = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const paras = (n: number, style = '') => Array.from({ length: n }, (_, i) => `<p${style}>Row ${i} of the plan</p>`).join('');
const nav = (n: number) => `<nav>${Array.from({ length: n }, (_, i) => `<a href="/p${i}">Page ${i}</a> `).join('')}</nav>`;

export interface Pair {
  bad: string;
  good: string;
  /** A second flaw of the same rule, or a page that must stay quiet for its own reason. */
  alsoBad?: string[];
  alsoGood?: string[];
  /** Only a real browser can see this one. */
  browser?: boolean;
  /** Buttons have to be pressed to see it. */
  interact?: boolean;
  /** A model has to be asked. In the tests a stand-in answers: a picture described with “zzznotice” is one of text. */
  model?: boolean;
}

/** A button and a dialog, with the script given. What is not said is left undone. */
const dialog = (script: string, inner = '<button id="x">Close</button>') =>
  sheet(
    `<button class="btn" id="o" type="button">Opening hours</button><dialog id="d" aria-label="Opening hours"><p>Tuesdays, six to nine.</p>${inner}</dialog><script>const o=document.getElementById('o'),d=document.getElementById('d'),x=document.getElementById('x');${script}</script>`,
  );
const WELL = 'o.onclick=()=>d.showModal();x.onclick=()=>d.close();';
const MENU = '.sub{display:none;list-style:none}';
const sub = '<ul class="sub"><li><a href="/juniors">Juniors</a></li><li><a href="/masters">Masters</a></li></ul>';
const nav2 = (extra: string) =>
  sheet(`<nav><ul><li class="top"><a href="/crews">Crews</a>${sub}</li></ul></nav>`, { css: `${MENU}.top:hover .sub{display:block}${extra}` });
const flash = (ms: number) =>
  sheet(
    `<button class="btn" type="button" onclick="const n=document.getElementById('n');n.textContent='Your place is held for one hour';setTimeout(()=>n.textContent='',${ms})">Hold a place</button><p id="n" role="status"></p>`,
  );

const signup = (tie: string, message: string) =>
  sheet(
    `<form novalidate onsubmit="event.preventDefault();document.getElementById('m').textContent='Enter your email';${tie}"><label for="e">Email</label><input id="e" name="email" type="email" required autocomplete="email"><span id="m" ${message}></span><button>Join</button></form>`,
  );
const dot = (alt: string) =>
  sheet(
    `<img src='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="80" height="80"%3E%3Ccircle cx="40" cy="40" r="30"/%3E%3C/svg%3E' width="80" height="80" alt="${alt}">`,
  );

export const PAIRS: Record<RuleId, Pair> = {
  'error-silent': {
    interact: true,
    bad: signup('', ''),
    good: signup('', 'role="alert"'),
    alsoGood: [signup("const e=document.getElementById('e');e.setAttribute('aria-describedby','m');e.focus()", '')],
  },
  'image-text': { model: true, bad: dot('zzznotice'), good: dot('A black dot') },
  'dialog-focus': {
    interact: true,
    bad: sheet(
      `<button class="btn" id="o" type="button">Opening hours</button><div role="dialog" aria-modal="true" aria-label="Hours" id="d" hidden><button id="x">Close</button></div><script>const o=document.getElementById('o'),d=document.getElementById('d');o.onclick=()=>d.hidden=false;document.addEventListener('keydown',e=>{if(e.key==='Escape')d.hidden=true})</script>`,
    ),
    good: dialog(WELL),
  },
  'dialog-leak': {
    interact: true,
    bad: sheet(
      `<button class="btn" id="o" type="button">Opening hours</button><div role="dialog" aria-modal="true" aria-label="Hours" id="d" hidden><button id="x">Close</button></div><p><a href="/a">Boats</a></p><script>const o=document.getElementById('o'),d=document.getElementById('d'),x=document.getElementById('x');o.onclick=()=>{d.hidden=false;x.focus()};document.addEventListener('keydown',e=>{if(e.key==='Escape'){d.hidden=true;o.focus()}})</script>`,
    ),
    good: dialog(WELL),
  },
  'dialog-escape': {
    interact: true,
    bad: dialog(`${WELL}d.addEventListener('cancel',e=>e.preventDefault());d.addEventListener('keydown',e=>{if(e.key==='Escape')e.preventDefault()});`),
    good: dialog(WELL),
  },
  'dialog-return': {
    interact: true,
    bad: dialog(`${WELL}d.addEventListener('close',()=>{o.hidden=true;setTimeout(()=>o.hidden=false,0)});`),
    good: dialog(WELL),
  },
  'hover-only': { interact: true, bad: nav2(''), good: nav2('.top:focus-within .sub{display:block}') },
  'message-gone': { interact: true, bad: flash(1500), good: flash(60_000) },
  'type-near': { bad: sheet(`${paras(6)}<p style="font-size:15.5px">Odd one</p>`), good: sheet(`${paras(6)}<p>Odd one</p>`) },
  'type-count': {
    bad: sheet([13, 14.5, 16, 18, 20, 22, 26, 30, 34, 38].map((s) => `<p style="font-size:${s}px">Size</p>`).join('')),
    good: sheet([14, 16, 20, 26, 34].map((s) => `<p style="font-size:${s}px">Size</p>`).join('')),
  },
  'family-count': {
    bad: sheet(`${['Georgia', 'Verdana', 'Courier New'].map((f) => `<p style="font-family:'${f}'">Text in ${f}</p>`).join('')}<p>Plain</p>`),
    good: sheet(['Georgia', 'Georgia', 'Verdana'].map((f) => `<p style="font-family:'${f}'">Text</p>`).join('')),
  },
  'colour-near': {
    bad: sheet('<p style="color:#333333">One</p><p style="color:#343434">Two</p>'),
    good: sheet('<p style="color:#333333">One</p><p style="color:#333333">Two</p>'),
  },
  'gap-odd': {
    bad: sheet(`<div>${Array.from({ length: 6 }, (_, i) => `<div style="margin-top:${i === 3 ? 19 : 24}px">Step ${i}</div>`).join('')}</div>`),
    good: sheet(`<div>${Array.from({ length: 6 }, (_, i) => `<div style="margin-top:24px">Step ${i}</div>`).join('')}</div>`),
  },
  'edge-odd': {
    bad: sheet(`<div>${Array.from({ length: 6 }, (_, i) => `<div style="margin-left:${i === 3 ? 2 : 0}px">Step ${i}</div>`).join('')}</div>`),
    good: sheet(`<div>${Array.from({ length: 6 }, (_, i) => `<div style="margin-left:${i === 3 ? 32 : 0}px">Step ${i}</div>`).join('')}</div>`),
  },
  'line-long': { bad: sheet(`<p>${LONG}</p>`, { css: 'main{max-width:1100px}' }), good: sheet(`<p>${LONG}</p>`, { css: 'main{max-width:520px}' }) },
  'lines-tight': { bad: sheet(`<p style="line-height:1.1">${LONG}</p>`), good: sheet(`<p>${LONG}</p>`) },
  'text-slow': {
    bad: sheet(`<p style="text-align:justify">${LONG}</p>`),
    alsoBad: [sheet(`<p style="text-transform:uppercase">${P}</p>`), sheet(`<p style="font-style:italic">${LONG}</p>`)],
    good: sheet(`<p>${LONG} <em>Bring a hat.</em></p><p style="text-transform:uppercase">New</p>`),
  },
  'text-tiny': { bad: sheet('<p style="font-size:10px">Terms apply</p>'), good: sheet('<p style="font-size:14px">Terms apply</p>') },

  'actions-compete': {
    bad: sheet('<a class="btn" href="/join">Join today</a> <a class="btn" href="/visit">Visit once</a>'),
    good: sheet('<a class="btn" href="/join">Join today</a> <a class="btn quiet" href="/visit">Visit once</a>'),
  },
  'action-far': {
    bad: sheet(`${nav(24)}<main><h1>Join the club</h1><a class="btn" href="/join">Join today</a></main>`),
    good: sheet(`<a href="#m">Skip to content</a>${nav(24)}<main id="m"><h1>Join the club</h1><a class="btn" href="/join">Join today</a></main>`),
    alsoGood: [sheet(`${nav(8)}<main><h1>Join the club</h1><a class="btn" href="/join">Join today</a></main>`)],
  },
  'link-dead': {
    bad: sheet('<p><a href="#">Prices</a></p>'),
    alsoBad: [sheet('<p><a href="#prices">Prices</a></p>'), sheet('<p><a href="javascript:void(0)">Prices</a></p>')],
    good: sheet('<p><a href="#prices">Prices</a></p><h2 id="prices">Prices</h2>'),
    alsoGood: [sheet('<p><a href="#">Back to top</a></p>')],
  },
  'link-script': { bad: sheet('<p><a href="javascript:show()">Show prices</a></p>'), good: sheet('<p><button class="btn">Show prices</button></p>') },
  'same-words': {
    bad: sheet('<p>Boats <a href="/boats">Read more</a></p><p>Oars <a href="/oars">Read more</a></p>'),
    good: sheet('<p>Boats <a href="/boats">Read more about boats</a></p><p>Oars <a href="/oars">Read more about oars</a></p>'),
    alsoGood: [sheet('<p><a href="/boats">Boats</a></p><p><a href="/boats/">Boats</a></p>')],
  },
  'link-vague': { bad: sheet('<p>For prices <a href="/prices">click here</a>.</p>'), good: sheet('<p>See the <a href="/prices">prices for 2026</a>.</p>') },
  'danger-alike': {
    bad: sheet('<button class="btn quiet">Keep my boat</button> <button class="btn quiet">Delete my account</button>'),
    good: sheet(
      '<button class="btn quiet">Keep my boat</button> <button class="btn quiet" style="color:#b3261e;border-color:#b3261e">Delete my account</button>',
    ),
  },
  'field-label': {
    bad: sheet('<form><input name="boat" placeholder="Name of your boat"><button class="btn">Send</button></form>'),
    good: sheet('<form><label for="b">Name of your boat</label><input id="b" name="boat"><button class="btn">Send</button></form>'),
    alsoGood: [sheet('<form><select aria-label="Boat"><option>Choose a boat</option><option>Skiff</option></select><button class="btn">Go</button></form>')],
  },
  'input-type': {
    bad: sheet('<form><label for="e">Email</label><input id="e" autocomplete="email"><button class="btn">Send</button></form>'),
    good: sheet('<form><label for="e">Email</label><input id="e" type="email" autocomplete="email"><button class="btn">Send</button></form>'),
  },
  autocomplete: {
    bad: sheet('<form><label for="e">Email</label><input id="e" type="email"><button class="btn">Send</button></form>'),
    good: sheet('<form><label for="e">Email</label><input id="e" type="email" autocomplete="email"><button class="btn">Send</button></form>'),
    alsoGood: [sheet('<form><label for="e">Contract address</label><input id="e"><button class="btn">Send</button></form>')],
  },
  'new-window': {
    bad: sheet('<p><a href="/map" target="_blank">Map of the river</a></p>'),
    good: sheet('<p><a href="/map" target="_blank">Map of the river (opens in a new tab)</a></p>'),
  },
  'form-submit': {
    bad: sheet('<form><label for="b">Name of your boat</label><input id="b"></form>'),
    good: sheet('<form><label for="b">Name of your boat</label><input id="b"><button class="btn">Send</button></form>'),
  },

  contrast: {
    bad: sheet('<p style="color:#999">Pay by Friday</p>'),
    alsoBad: [
      sheet('<p style="color:oklch(0.75 0.05 250)">Pay by Friday</p>'),
      sheet(
        '<svg width="200" height="60" role="img" aria-label="Pay"><rect width="200" height="60" fill="#d62b18"/><text x="20" y="36" fill="#15181a" font-size="17">Pay by Friday</text></svg>',
      ),
      sheet('<p style="opacity:.4">Pay by Friday</p>'),
      sheet('<div style="background:linear-gradient(#fff,#eee)"><p style="color:#aaa">Pay by Friday</p></div>'),
      sheet('<div style="background:#fff"><p style="background:rgba(255,255,255,.6);color:#8a8a8a">Pay by Friday</p></div>'),
      sheet('<form><input id="b" aria-label="Boat" type="search" placeholder="Search boats" style="--x:1"><button class="btn">Go</button></form>', {
        css: '::placeholder{color:#bbb}',
      }),
    ],
    good: sheet('<p style="color:#595959">Pay by Friday</p>'),
    alsoGood: [
      sheet(
        '<svg width="200" height="60" role="img" aria-label="Pay"><rect width="200" height="60" fill="#8f1500"/><text x="20" y="36" fill="#fff" font-size="17">Pay by Friday</text></svg>',
      ),
      sheet('<p><button class="btn" disabled style="color:#aaa;background:#ddd">Pay</button></p>'),
      sheet('<p style="color:#888;font-size:28px">Pay by Friday</p>'),
      // White on dark, below a section that changes height with the window: a picture of the whole page would be off.
      sheet(
        '<div style="height:100vh"></div><div style="background:linear-gradient(#123,#234)"><p style="color:#fff">Pay by Friday</p></div><div style="height:900px"></div>',
      ),
      // The stylesheet says white on white. What is really behind it is dark.
      sheet(
        '<div style="position:relative;height:80px"><div style="position:absolute;inset:0;background:#123"></div><p style="position:relative;color:#fff">Pay by Friday</p></div>',
      ),
    ],
  },
  'image-alt': {
    bad: sheet(`<img src="${DOT}" width="80" height="80">`),
    alsoBad: [
      sheet(`<div role="img" style="width:40px;height:40px;background:#0b57d0"></div>`),
      sheet(`<form><input type="image" src="${DOT}" width="40" height="40"></form>`),
    ],
    good: sheet(`<img src="${DOT}" width="80" height="80" alt="Two rowers in a double scull">`),
    alsoGood: [sheet(`<img src="${DOT}" width="80" height="80" alt="">`)],
  },
  'alt-words': {
    bad: sheet(`<img src="${DOT}" width="80" height="80" alt="IMG_2041.jpg">`),
    alsoBad: [
      sheet(`<img src="${DOT}" width="80" height="80" alt="image">`),
      sheet(`<a href="/boats"><img src="${DOT}" width="80" height="80" alt="Our boats">Our boats</a>`),
    ],
    good: sheet(`<img src="${DOT}" width="80" height="80" alt="Two rowers in a double scull">`),
  },
  'control-name': {
    bad: sheet('<button class="btn"><svg width="16" height="16"><path d="M0 0L16 16" stroke="#fff"/></svg></button>'),
    alsoBad: [sheet(`<a href="/boats"><img src="${DOT}" width="80" height="80" alt=""></a>`)],
    good: sheet('<button class="btn" aria-label="Close"><svg width="16" height="16"><path d="M0 0L16 16" stroke="#fff"/></svg></button>'),
  },
  'field-name': {
    bad: sheet('<form><p>Name of your boat</p><input><button class="btn">Send</button></form>'),
    good: sheet('<form><label>Name of your boat <input></label><button class="btn">Send</button></form>'),
  },
  'frame-title': {
    bad: sheet('<iframe srcdoc="<p>Map</p>" width="300" height="150"></iframe>'),
    good: sheet('<iframe srcdoc="<p>Map</p>" title="Map of the river" width="300" height="150"></iframe>'),
  },
  'label-in-name': {
    bad: sheet('<button class="btn" aria-label="Submit form">Join today</button>'),
    good: sheet('<button class="btn" aria-label="Join today, step 1 of 2">Join today</button>'),
    alsoGood: [sheet('<button class="btn" aria-label="Skip to content, shortcut Alt + 0">Skip to content (Alt+0)</button>')],
  },
  'heading-none': { bad: sheet(`<main><p>${LONG}</p></main>`), good: sheet(`<main><h1>Join</h1><p>${LONG}</p></main>`) },
  'heading-first': { bad: sheet('<main><h2>Prices</h2><p>From 10 a month.</p></main>'), good: sheet('<main><h1>Prices</h1><p>From 10 a month.</p></main>') },
  'heading-skip': { bad: sheet('<h4>Prices</h4><p>From 10 a month.</p>'), good: sheet('<h2>Prices</h2><p>From 10 a month.</p>') },
  'heading-empty': { bad: sheet('<h2></h2><p>From 10 a month.</p>', { css: 'h2{min-height:20px}' }), good: sheet('<h2>Prices</h2><p>From 10 a month.</p>') },
  'heading-fake': {
    bad: sheet(`<p><b>Prices and dates</b></p><p>${P}</p>`),
    good: sheet(`<h2>Prices and dates</h2><p>${P}</p>`),
    alsoGood: [sheet(`<p><b>Bring a hat.</b></p><p>${P}</p>`)],
  },
  'main-missing': { bad: sheet(`<main hidden></main><h1>Join</h1><p>${LONG}</p>`), good: sheet(`<main><h1>Join</h1><p>${LONG}</p></main>`) },
  'lang-missing': { bad: sheet('<p>Hello</p>', { html: '' }), alsoBad: [sheet('<p>Hello</p>', { html: 'lang="english-uk-x"' })], good: sheet('<p>Hello</p>') },
  'lang-wrong': {
    bad: sheet(
      '<main><h1>Le club</h1><p>Le club se réunit tous les mardis dans le hangar à bateaux. Les nouveaux membres peuvent emprunter un bateau pour les trois premiers mois, et une rame est prêtée avec le bateau.</p></main>',
    ),
    good: sheet(
      '<main><h1>Le club</h1><p>Le club se réunit tous les mardis dans le hangar à bateaux. Les nouveaux membres peuvent emprunter un bateau pour les trois premiers mois, et une rame est prêtée avec le bateau.</p></main>',
      { html: 'lang="fr"' },
    ),
  },
  'lang-part': {
    bad: sheet(`<p>${LONG}</p><blockquote>La vie est un long fleuve tranquille, et nous sommes les rameurs qui ne le savent pas.</blockquote>`),
    good: sheet(`<p>${LONG}</p><blockquote lang="fr">La vie est un long fleuve tranquille, et nous sommes les rameurs qui ne le savent pas.</blockquote>`),
  },
  'title-missing': { bad: sheet('<p>Hello</p>', { title: 'Untitled' }), good: sheet('<p>Hello</p>') },
  'table-heads': {
    bad: sheet('<table><tr><td>Day</td><td>Time</td></tr><tr><td>Tuesday</td><td>18:00</td></tr></table>'),
    good: sheet('<table><tr><th scope="col">Day</th><th scope="col">Time</th></tr><tr><td>Tuesday</td><td>18:00</td></tr></table>'),
    alsoGood: [sheet('<table role="presentation"><tr><td>Day</td><td>Time</td></tr><tr><td>Tuesday</td><td>18:00</td></tr></table>')],
  },
  'list-shape': {
    bad: sheet('<p>- Bring a hat<br>- Bring water<br>- Bring a towel</p>'),
    alsoBad: [
      sheet('<div><li>Hat</li><li>Water</li></div>'),
      sheet('<ul><div>Hat</div><li>Water</li></ul>'),
      sheet('<dt>Skiff</dt><dd>A small boat</dd>'),
      sheet('<main><h1>Bring</h1>* Hat <br>* Water <br>* Towel</main>'),
    ],
    good: sheet('<ul><li>Bring a hat</li><li>Bring water</li><li>Bring a towel</li></ul>'),
    alsoGood: [
      sheet('<svg viewBox="0 0 90 90" role="img" aria-label="Three hats"><text y="20">1. Hat</text><text y="40">2. Hat</text><text y="60">3. Hat</text></svg>'),
    ],
  },
  'role-unknown': { bad: sheet('<div role="buttn" tabindex="0">Join</div>'), good: sheet('<div role="button" tabindex="0">Join</div>') },
  'role-state': {
    bad: sheet('<div role="checkbox" tabindex="0" style="padding:8px">I can swim</div>'),
    good: sheet('<div role="checkbox" aria-checked="false" tabindex="0" style="padding:8px">I can swim</div>'),
  },
  'id-missing': {
    bad: sheet('<p id="hint">Two words.</p><label for="b">Boat</label><input id="b" aria-describedby="hnt">'),
    good: sheet('<p id="hint">Two words.</p><label for="b">Boat</label><input id="b" aria-describedby="hint">'),
  },
  'id-twice': {
    bad: sheet('<label for="b">Boat</label><input id="b"><label for="b">Oar</label><input id="b" aria-label="Oar">'),
    good: sheet('<label for="b">Boat</label><input id="b"><label for="o">Oar</label><input id="o">'),
  },
  'hidden-focus': {
    bad: sheet('<div aria-hidden="true"><a href="/join">Join</a></div>'),
    good: sheet('<div aria-hidden="true"><a href="/join" tabindex="-1">Join</a></div>'),
  },
  'group-name': {
    bad: sheet('<p>Can you swim?</p><label><input type="radio" name="s"> Yes</label><label><input type="radio" name="s"> No</label>'),
    alsoBad: [sheet('<fieldset><label for="b">Boat</label><input id="b"></fieldset>')],
    good: sheet(
      '<fieldset><legend>Can you swim?</legend><label><input type="radio" name="s"> Yes</label><label><input type="radio" name="s"> No</label></fieldset>',
    ),
  },
  'zoom-blocked': {
    bad: sheet('<p>Hello</p>', { head: '<meta name="viewport" content="width=device-width, user-scalable=no">' }),
    good: sheet('<p>Hello</p>', { head: '<meta name="viewport" content="width=device-width, initial-scale=1">' }),
  },
  refresh: { bad: sheet('<p>Hello</p>', { head: '<meta http-equiv="refresh" content="60">' }), good: sheet('<p>Hello</p>') },
  autoplay: { bad: sheet('<audio src="song.mp3" autoplay loop></audio>'), good: sheet('<audio src="song.mp3" controls></audio>') },
  captions: {
    bad: sheet('<video src="race.mp4" controls width="320" height="180"></video>'),
    good: sheet('<video src="race.mp4" controls width="320" height="180"><track kind="captions" src="race.vtt" srclang="en"></video>'),
  },
  'css-words': {
    bad: sheet('<p class="due">Friday</p>', { css: '.due::before{content:"Pay before: "}' }),
    good: sheet('<p class="due">Pay before: Friday</p>', { css: '.due::before{content:"→ "}' }),
  },
  'spaced-letters': { bad: sheet('<p>W E L C O M E to the club</p>'), good: sheet('<p style="letter-spacing:.3em">WELCOME to the club</p>') },
  'focus-unseen': {
    bad: sheet('<a href="/join" class="btn">Join</a>', { css: 'a:focus,a:focus-visible{outline:none}' }),
    good: sheet('<a href="/join" class="btn">Join</a>'),
  },

  'keyboard-trap': {
    browser: true,
    alsoBad: [
      sheet(
        '<button class="btn">One</button> <button class="btn" onkeydown="if(event.key===\'Tab\')event.preventDefault()">Two</button> <button class="btn">Three</button>',
      ),
    ],
    bad: sheet(
      '<button class="btn">One</button><textarea aria-label="Notes" onkeydown="if(event.key===\'Tab\')event.preventDefault()"></textarea><button class="btn">Two</button>',
    ),
    good: sheet('<button class="btn">One</button><textarea aria-label="Notes"></textarea><button class="btn">Two</button>'),
  },
  'mouse-only': {
    bad: sheet('<div onclick="go()" class="btn">Join</div>'),
    alsoBad: [sheet('<p onmouseover="show()">Prices</p>')],
    good: sheet('<button onclick="go()" class="btn">Join</button>'),
  },
  'tab-order': {
    bad: sheet('<a href="/a" class="btn">First</a> <a href="/b" class="btn quiet" tabindex="3">Second</a>'),
    alsoBad: [
      sheet('<div style="display:flex;flex-direction:row-reverse;gap:12px"><a href="/a" class="btn">First</a><a href="/b" class="btn quiet">Second</a></div>'),
    ],
    good: sheet('<div style="display:flex;gap:12px"><a href="/a" class="btn">First</a><a href="/b" class="btn quiet">Second</a></div>'),
  },
  'focus-acts': {
    browser: true,
    bad: sheet('<a href="/map" class="btn" onkeydown="window.open(\'about:blank\')">Map</a> <a href="/a">Boats</a>'),
    alsoBad: [
      sheet(
        '<form action="https://example.org/send"><label for="b">Boat</label><input id="b" onfocus="this.form.submit()"><button class="btn">Send</button></form>',
      ),
    ],
    good: sheet('<a href="/map" class="btn" onclick="window.open(\'about:blank\')">Map</a> <a href="/a">Boats</a>'),
  },
  'focus-covered': {
    browser: true,
    bad: sheet(
      `<div style="position:fixed;inset:0 0 auto 0;height:90px;background:#eee;z-index:2">Members</div><main><h1 style="margin-top:0">Join</h1><a href="/join">Join today</a></main>`,
      { css: 'main{padding-top:0}h1{font-size:20px}' },
    ),
    good: sheet(`<div style="background:#eee;height:90px">Members</div><main><h1 style="margin-top:0">Join</h1><a href="/join">Join today</a></main>`, {
      css: 'main{padding-top:0}h1{font-size:20px}',
    }),
  },
  'sideways-scroll': {
    bad: sheet('<div style="width:600px;background:#eee">Opening hours</div>'),
    alsoBad: [sheet(`<div style="overflow:auto"><p style="width:900px">${P}</p></div>`)],
    good: sheet('<div style="max-width:600px;background:#eee">Opening hours</div>'),
    alsoGood: [sheet('<table style="width:600px"><tr><th>Day</th></tr><tr><td>Tuesday</td></tr></table>')],
  },
  'cut-at-zoom': { bad: sheet(`<div style="height:60px;overflow:hidden">${P}</div>`), good: sheet(`<div style="min-height:60px;overflow:hidden">${P}</div>`) },
  'cut-when-spaced': {
    bad: sheet('<div style="width:150px;white-space:nowrap;overflow:hidden">Tuesday, half six</div>'),
    good: sheet('<div style="width:150px;overflow:hidden">Tuesday, half six</div>'),
  },
  'target-small': {
    bad: sheet(
      '<p><button style="width:16px;height:16px;padding:0;margin:0;border:0">+</button><button style="width:16px;height:16px;padding:0;margin:0;border:0">-</button></p>',
    ),
    good: sheet(
      '<p><button style="width:28px;height:28px;padding:0;margin:0;border:0">+</button><button style="width:28px;height:28px;padding:0;margin:0;border:0">-</button></p>',
    ),
    alsoGood: [
      sheet(
        '<p><button style="width:16px;height:16px;padding:0;margin:0 40px 0 0;border:0">+</button><button style="width:16px;height:16px;padding:0;border:0">-</button></p>',
      ),
    ],
  },
  'link-colour-only': {
    bad: sheet(`<p>${P} <a href="/hats" style="text-decoration:none;color:#0a5c36">Bring a hat</a> when the sun is out.</p>`),
    alsoBad: [sheet(`<p>${P} <a href="/hats" style="text-decoration:none;color:inherit">Bring a hat</a> when the sun is out.</p>`)],
    good: sheet(`<p>${P} <a href="/hats">Bring a hat</a> when the sun is out.</p>`),
    alsoGood: [sheet(`<p style="color:#000">${P} <a href="/hats" style="text-decoration:none;color:#2f7bff">Bring a hat</a> when the sun is out.</p>`)],
  },
  'status-colour-only': {
    bad: sheet(
      ['#c62828', '#2e7d32', '#c62828', '#2e7d32']
        .map((c, i) => `<p><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c}"></span> Boat ${i}</p>`)
        .join(''),
    ),
    good: sheet(
      ['#c62828', '#2e7d32', '#c62828', '#2e7d32']
        .map(
          (c, i) =>
            `<p><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${c}"></span> Boat ${i}, ${c === '#c62828' ? 'broken' : 'ready'}</p>`,
        )
        .join(''),
    ),
  },
  'sense-words': {
    bad: sheet('<p>Fields marked in red are required.</p>'),
    alsoBad: [sheet('<p>Press the round button to begin.</p>')],
    good: sheet('<p>Fields marked “required” must be filled in. The Red Lion is on the right bank.</p>'),
  },
  motion: {
    bad: sheet('<div style="width:40px;height:40px;background:#0b57d0;animation:m 2s infinite"></div>', {
      css: '@keyframes m{to{transform:translateX(80px)}}',
    }),
    alsoBad: [sheet('<marquee>Race on Sunday</marquee>')],
    good: sheet('<div class="m"></div>', {
      css: '.m{width:40px;height:40px;background:#0b57d0;animation:m 2s infinite}@keyframes m{to{transform:translateX(80px)}}@media(prefers-reduced-motion:reduce){.m{animation:none}}',
    }),
  },
};
