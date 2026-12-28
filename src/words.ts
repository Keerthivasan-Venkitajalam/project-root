// Words from a model, if you want them. It may rephrase findings and put them in order. It may not add any.
// Every sentence must name a finding by its id, and may only use numbers that finding contains. The rest is dropped.

import { clean } from './clean.ts';
import type { Finding, Review } from './types.ts';

export interface Model {
  model: string;
  /** Any OpenAI-compatible address. A local Ollama answers at http://localhost:11434/v1. */
  endpoint: string;
  key?: string;
  timeout?: number;
}

const brief = (f: Finding) => ({
  id: f.id,
  what: f.title,
  element: f.places[0]!.text || f.places[0]!.selector,
  places: f.places.length,
  measured: f.measured,
  limit: f.limit,
  fix: f.fix,
  who: f.who,
  weight: f.weight,
});

const ASK = `You get the findings of a design review as JSON. Each has an id.
Answer with JSON only: {"notes":[{"id":"<id from the list>","text":"<one plain sentence that says what to change and why>"}]}
Put the most useful change first. Use only facts and numbers from that finding. Do not add findings, praise or advice of your own.`;

const numbers = (s: string) => s.match(/\d+(?:\.\d+)?/g) ?? [];

/** Keeps what points at a finding. Returns the notes in the model's order, and what was thrown away. */
export function sift(answer: string, findings: readonly Finding[]): { notes: Map<string, string>; dropped: string[] } {
  const notes = new Map<string, string>();
  const dropped: string[] = [];
  let list: unknown;
  try {
    list = (JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as { notes?: unknown }).notes;
  } catch {
    return { notes, dropped: answer.trim() ? [answer.trim().slice(0, 200)] : [] };
  }
  if (!Array.isArray(list)) return { notes, dropped: [answer.trim().slice(0, 200)] };
  for (const n of list as { id?: unknown; text?: unknown }[]) {
    const said = typeof n?.text === 'string' ? n.text.replace(/\s+/g, ' ').trim() : '';
    const f = findings.find((x) => x.id === n?.id);
    const known = f ? new Set(numbers(JSON.stringify(brief(f)))) : new Set<string>();
    if (!f || !said || said.length > 400 || notes.has(f.id) || numbers(said).some((x) => !known.has(x))) dropped.push(said || JSON.stringify(n).slice(0, 200));
    else notes.set(f.id, said);
  }
  return { notes, dropped };
}

export async function withWords(r: Review, m: Model): Promise<Review> {
  if (!r.findings.length) return r;
  const key = m.key ?? process.env.CRITWALL_KEY;
  const res = await fetch(`${m.endpoint.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({
      model: m.model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: ASK },
        { role: 'user', content: JSON.stringify(r.findings.map(brief)) },
      ],
    }),
    signal: AbortSignal.timeout(m.timeout ?? 120_000),
  });
  if (!res.ok) throw new Error(`${m.endpoint} answered ${res.status}`);
  const answer = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? '';
  const { notes, dropped } = sift(clean(answer), r.findings);
  const order = [...notes.keys()];
  const at = (f: Finding) => (order.includes(f.id) ? order.indexOf(f.id) : order.length);
  // The model orders findings of the same weight. It cannot move a small thing above someone being stopped.
  const weight = { stops: 0, slows: 1, look: 2 };
  const findings = r.findings
    .map((f) => (notes.has(f.id) ? { ...f, note: notes.get(f.id)! } : f))
    .sort((a, b) => weight[a.weight] - weight[b.weight] || at(a) - at(b));
  return { ...r, findings, words: { model: m.model, kept: notes.size, dropped } };
}
