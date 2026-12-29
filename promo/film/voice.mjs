// node voice.mjs   Puts every phrase of the recording where its picture is: build/voice.wav and the captions.
// voice/take-1.json says when each word is heard. Phrases stand here in the order they were read, with the second of their scene.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { LENGTH, S, SCENES } from './lines.mjs';
const SAY = {
  page: [[1.4, 'This is a very good website.'], [4.0, 'Look at it as long as you like.'], [8.9, 'You will not find much.']],
  layers: [[0.6, 'But you only see the front of it.'], [2.9, 'Behind that are the words.'], [4.85, 'Where things lead.'], [6.35, 'What things are called.'], [8.1, 'And who can use them.'], [10.0, 'So critwall sends four reviewers, and each one gets a different light.']],
  aesthetic: [[2.1, 'Aesthetic looks at what you see.'], [4.4, 'It does not ask if it is pretty.'], [6.5, 'It asks if the page keeps its own rules.'], [9.8, 'Two whites, one step apart.'], [12.7, 'Your eye would need two.']],
  flow: [[0.6, 'Flow wants to get somewhere.'], [2.7, 'It pulls on every link and looks where the thread ends.'], [7.9, 'Deploy now goes to sign up.'], [11.3, 'Further down, deploy now goes somewhere else.'], [14.7, 'Same words. Different door.']],
  access: [[0.7, 'Accessibility switches the picture off.'], [3.5, 'What is left is what a screen reader gets.'], [7.7, 'Three cards.'], [9.5, 'This one says: Agents.'], [11.5, 'This one says: Sandbox.'], [13.6, 'And this one is a link without a name.'], [16.3, 'It has words. You can see them.'], [19.0, 'They are switched off for everyone who can’t.']],
  persona: [[0.4, 'Persona is somebody else every time.'], [3.3, 'Somebody without a mouse:'], [7.2, 'a hundred and six stops, and no dead end.'], [11.8, 'Somebody who needs wider letters:'], [14.7, 'and the last line is gone.'], [20.4, 'Somebody in bright sunlight,'], [23.0, 'and a small blue word that misses the limit by four hundredths.']],
  compare: [[0.3, 'Then they compare notes.'], [2.1, 'Accessibility says: in eight places, nobody can see where the keyboard is.'], [7.2, 'Persona says: I was just there.'], [9.6, 'Look. There is a ring around every one.'], [14.6, 'So eight remarks come off the list.']],
  pages: [[1.2, 'Then eight more pages.'], [3.4, 'Over all nine, seventy three times, one reviewer talked another one out of it.']],
  list: [[0.2, 'What is left is nine notes.'], [2.45, 'One stops somebody.'], [4.3, 'Three slow somebody down.'], [7.0, 'Five are worth a look.'], [10.2, 'On a page like this, nine is a compliment.']],
  end: [[0.8, 'Is it beautiful?'], [2.5, 'You can see that for yourself.'], [5.5, 'Critwall looks at the rest.']],
};
const plain = (s) => s.toLowerCase().replace(/’/g, "'").replace(/[^a-z' ]/g, '');
if (plain(Object.values(SAY).flat().map((x) => x[1]).join(' ')) !== plain(SCENES.map((s) => s.says).join(' '))) throw new Error('voice.mjs and lines.mjs say different things');
const heard = JSON.parse(readFileSync('voice/take-1.json', 'utf8')), RATE = 48000;
const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', 'voice/take-1.mp3', '-af', 'highpass=f=65,acompressor=threshold=-24dB:ratio=2.2:attack=8:release=140,loudnorm=I=-17:TP=-2:LRA=9', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 2 ** 28 }), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
// Walk through the phrases and the heard words side by side. The letters must agree, almost.
const cues = []; let w = 0; for (const [id, list] of Object.entries(SAY)) for (const [t, text] of list) { const want = plain(text).replace(/[ ']/g, ''), a = w; let got = ''; while (got.length < want.length - 1 && w < heard.length) got += heard[w++][0].replace(/[^a-z]/g, ''); if (Math.abs(got.length - want.length) > 1) throw new Error(`"${text}" heard as "${got}"`); cues.push({ at: S[id] + t, text, from: heard[a][1], to: heard[w - 1][2], got }); }
if (w !== heard.length) throw new Error(`${heard.length - w} words left over`);
/** The quietest moment between two phrases. */
const quiet = (a, b) => { let best = (a + b) / 2, low = 1e9; for (let t = a; t <= b; t += 0.004) { let e = 0; for (let i = -480; i < 480; i++) e += Math.abs(x[Math.round(t * RATE) + i] ?? 0); if (e < low) { low = e; best = t; } } return best; };
const out = new Float32Array(Math.round(LENGTH * RATE)); let end = 0; const late = [];
for (const [i, c] of cues.entries()) { const p = cues[i - 1], n = cues[i + 1], a = p ? Math.max(c.from - 0.22, quiet(p.to - 0.02, c.from + 0.03)) : Math.max(0, c.from - 0.1), b = n ? Math.min(c.to + 0.4, quiet(c.to - 0.02, n.from + 0.03)) : c.to + 0.6; c.end = c.at + c.to - c.from; const start = c.at - (c.from - a), k = Math.round(a * RATE), len = Math.round((b - a) * RATE), o = Math.round(start * RATE); if (start < end - 0.02) late.push(`"${c.text}" starts ${(end - start).toFixed(2)} s too early`); end = start + b - a; for (let j = 0; j < len; j++) if (o + j < out.length) out[o + j] += (x[k + j] ?? 0) * Math.min(1, j / 240, (len - j) / 900); }
const pcm = Buffer.alloc(44 + out.length * 2); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + out.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(out.length * 2, 40); out.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync('build/voice.wav', pcm);
const clock = (t) => new Date(t * 1000).toISOString().slice(11, 23); writeFileSync('critwall.vtt', `WEBVTT\n${cues.map((c, i) => `\n${clock(c.at - 0.05)} --> ${clock(Math.min(c.end + 0.7, (cues[i + 1]?.at ?? LENGTH) - 0.08))}\n${c.text[0].toUpperCase()}${c.text.slice(1)}\n`).join('')}`);
console.log(cues.map((c) => `${c.at.toFixed(1)}-${c.end.toFixed(1)} ${c.text}`).join('\n'));
if (late.length) throw new Error(late.join('\n'));
