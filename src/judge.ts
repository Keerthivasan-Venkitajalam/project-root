// A model that answers one narrow question at a time, about one thing critwall already found. It runs on this
// computer (Ollama, or anything that speaks the OpenAI way). What it says is used only when it is sure.

import type { Pixels } from './stage/types.ts';

export interface Judge {
  model: string;
  /** How likely the answer is yes, from the model's own token probabilities. Null when it says neither. */
  yes(question: string, picture?: Pixels): Promise<number | null>;
  /** A short answer in words. */
  say(question: string, picture?: Pixels): Promise<string>;
}

export interface JudgeAsk {
  model: string;
  endpoint: string;
  /** Turns pixels into a data URL. */
  draw: (p: Pixels) => string;
  key?: string;
  timeout?: number;
}

interface Answer {
  choices?: { message?: { content?: string }; logprobs?: { content?: { top_logprobs?: { token: string; logprob: number }[] }[] } }[];
}

export function judge(o: JudgeAsk): Judge {
  const ask = async (question: string, picture: Pixels | undefined, more: object) => {
    const content = picture
      ? [
          { type: 'text', text: question },
          { type: 'image_url', image_url: { url: o.draw(picture) } },
        ]
      : question;
    const res = await fetch(`${o.endpoint.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(o.key ? { authorization: `Bearer ${o.key}` } : {}) },
      // No thinking aloud: a small model talks itself round in circles, and the first word is what is measured.
      body: JSON.stringify({ model: o.model, temperature: 0, seed: 1, reasoning_effort: 'none', messages: [{ role: 'user', content }], ...more }),
      signal: AbortSignal.timeout(o.timeout ?? 120_000),
    });
    if (!res.ok) throw new Error(`${o.endpoint} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return ((await res.json()) as Answer).choices?.[0];
  };
  return {
    model: o.model,
    async yes(question, picture) {
      const c = await ask(`${question}\nAnswer with one word: yes or no.`, picture, { max_tokens: 1, logprobs: true, top_logprobs: 10 });
      let y = 0;
      let n = 0;
      for (const t of c?.logprobs?.content?.[0]?.top_logprobs ?? []) {
        const word = t.token.trim().toLowerCase();
        if (word === 'yes') y += Math.exp(t.logprob);
        else if (word === 'no') n += Math.exp(t.logprob);
      }
      return y + n > 0.5 ? y / (y + n) : null;
    },
    async say(question, picture) {
      const c = await ask(question, picture, { max_tokens: 80 });
      return (c?.message?.content ?? '').replace(/\s+/g, ' ').trim();
    },
  };
}
