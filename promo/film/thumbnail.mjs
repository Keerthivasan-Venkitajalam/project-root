// node thumbnail.mjs   The picture that stands for the film. The page in layers is second 20.4 of critwall.mp4, the words are thumbnail.html.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
const here = import.meta.dirname;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '20.4', '-i', join(here, 'critwall.mp4'), '-frames:v', '1', '-update', '1', join(here, 'build/thumbnail-plate.png')]);
const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(join(here, 'thumbnail.html')).href); await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: join(here, 'thumbnail.jpg'), type: 'jpeg', quality: 92 }); await b.close();
