// The review as one HTML file that needs nothing else: the page on the wall, the four sheets over it, and the list.

import { createHash } from 'node:crypto';
import type { Review } from '../types.ts';
import { assets } from './assets.ts';
import { list, overlay, tabs } from './list.ts';
import { esc } from './marks.ts';
import { summary } from './text.ts';

export async function page(r: Review): Promise<string> {
  const { css, js } = await assets();
  const name = esc(r.title || 'A page with no title');
  const web = /^https?:/i.test(r.page);
  const wall = r.shot
    ? `<section class="wall" aria-label="The page on the wall"><div class="tabs">${tabs(r)}</div><div class="view" tabindex="0" role="region" aria-label="The page with the marks on it"><div class="pinned" data-w="${r.shot.w}"><img src="${r.shot.src}" width="${r.shot.w}" height="${r.shot.h}" alt="The page as it was reviewed">${overlay(r, r.shot.w, r.shot.h)}</div></div></section>`
    : '';
  const words = r.words
    ? `<p class="words">${esc(r.words.model)} rephrased the findings. ${r.words.dropped.length} of its ${r.words.kept + r.words.dropped.length} sentences did not point at one and were dropped.</p>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}, reviewed</title>
<style>${css}</style>
</head>
<body>
<main class="drawing">
<header class="block"><div><h1>${name}</h1>${web ? `<a href="${esc(r.page)}">${esc(r.page)}</a>` : `<p>${esc(r.page)}</p>`}</div><p><span class="label">Agreed</span>${summary(r)}</p><p><span class="label">Reviewed</span>${esc(r.when.slice(0, 16).replace('T', ' '))} UTC</p><p><span class="label">By</span>critwall ${esc(r.version)}, in ${(r.took / 1000).toFixed(1)} s</p></header>
<div class="room">${wall}<section class="agreed" aria-label="The list">${words}${list(r)}</section></div>
</main>
<script>${js}</script>
</body>
</html>
`;
}
