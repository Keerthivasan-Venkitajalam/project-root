// Pressing a button must not send anything: whatever it tries, the server hears only plain reads.

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, expect, it } from 'vitest';
import { review } from '../src/coordinator.ts';
import { openStage } from '../src/stage/browser.ts';
import { browser, quit } from './browser.ts';

afterAll(quit);

it('presses a button without anything reaching the server', async () => {
  const heard: string[] = [];
  const server = createServer((q, s) => {
    heard.push(`${q.method} ${q.url}`);
    s.setHeader('content-type', 'text/html');
    s.end(`<!doctype html><html lang="en"><title>Club</title><main><h1>Club</h1><button type="button">Show times</button><form novalidate action="/form" method="get"><label>Email <input name="e" required></label><button>Join</button></form></main>
<script>document.querySelector('button').onclick = () => {
  fetch('/fetched', { method: 'POST' });
  navigator.sendBeacon('/beacon', 'x');
  const w = new WebSocket('ws://' + location.host + '/socket');
  w.onopen = () => w.send('x');
  window.open('/window', '_blank');
}</script>`);
  });
  server.on('upgrade', (q, socket) => {
    heard.push(`UPGRADE ${q.url}`);
    socket.destroy();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const stage = await openStage(await browser(), { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` });
  try {
    const r = await review(stage, { version: 'test', interact: true });
    expect(r.unjudged.filter((u) => u.broke)).toEqual([]);
    expect(r.looked.persona.join()).toContain('1 safe button pressed');
    expect(heard.filter((h) => !/^GET \/(favicon\.ico|window)?$/.test(h))).toEqual([]);
  } finally {
    await stage.close();
    server.closeAllConnections();
    server.close();
  }
}, 60_000);
