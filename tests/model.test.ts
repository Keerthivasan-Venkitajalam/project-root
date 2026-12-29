// The model client against a stand-in server, and the lines given to each coding agent.

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { CLIENTS, connect, RULES_FOR_AGENTS } from '../src/connect.ts';
import { judge } from '../src/judge.ts';

it('reads the probability of yes from the first token, and says nothing when the model says neither', async () => {
  const sent: Record<string, unknown>[] = [];
  let tokens = [
    { token: 'Yes', logprob: Math.log(0.6) },
    { token: ' yes', logprob: Math.log(0.2) },
    { token: 'no', logprob: Math.log(0.2) },
  ];
  const server = createServer(async (q, s) => {
    let body = '';
    for await (const part of q) body += part;
    sent.push(JSON.parse(body) as Record<string, unknown>);
    s.end(JSON.stringify({ choices: [{ message: { content: ' A  red\ncircle ' }, logprobs: { content: [{ top_logprobs: tokens }] } }] }));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const j = judge({ model: 'm', endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`, draw: () => 'data:image/png;base64,AA' });
  try {
    expect(await j.yes('A?')).toBeCloseTo(0.8);
    expect(await j.say('B', { w: 1, h: 1, data: new Uint8Array(4) })).toBe('A red circle');
    expect(sent[0]).toMatchObject({ model: 'm', reasoning_effort: 'none', max_tokens: 1, logprobs: true });
    expect(JSON.stringify(sent[1])).toContain('image_url');
    tokens = [{ token: 'Maybe', logprob: Math.log(0.9) }];
    expect(await j.yes('C?')).toBeNull();
  } finally {
    server.close();
  }
});

it('gives each agent a server to add and the same rules', () => {
  for (const who of CLIENTS) {
    const said = connect(who, 'C:\\tools\\critwall\\dist\\cli.mjs');
    expect(said, who).toContain('"C:\\\\tools\\\\critwall\\\\dist\\\\cli.mjs"');
    expect(said, who).toContain(RULES_FOR_AGENTS);
  }
  expect(connect('codex', '/c.mjs')).toContain('tool_timeout_sec = 600');
  // Started by npx, it lies in a cache that is emptied one day. No agent may be sent there.
  for (const who of CLIENTS) {
    const said = connect(who, 'C:\\npm-cache\\_npx\\1a2b\\node_modules\\critwall\\dist\\cli.mjs');
    expect(said, who).toContain('github:Keerthivasan-Venkitajalam/critwall#run');
    expect(said, who).not.toContain('_npx');
  }
});
