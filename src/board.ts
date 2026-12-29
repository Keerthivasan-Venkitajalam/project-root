// The shared board. Reviewers pin what they measured, read what the others pinned, and can wait for a fact another one is finding out.

import type { Judge } from './judge.ts';
import type { Raw, ReviewerId, Unjudged } from './types.ts';

export interface Pin {
  by: ReviewerId;
  raw: Raw;
}

/** Facts that one reviewer works out and others use. */
export interface Shared {
  /** The main action, as the flow reviewer sees it. */
  main: { selector: string; words: string } | null;
}

export class Board {
  readonly pins: Pin[] = [];
  /** Whether buttons may be pressed to see what they open. */
  interact = false;
  /** A model for the questions only meaning can settle. */
  judge?: Judge;
  readonly unjudged: Unjudged[] = [];
  readonly looked: Record<ReviewerId, string[]> = { aesthetic: [], flow: [], accessibility: [], persona: [] };
  #facts = new Map<string, { promise: Promise<unknown>; tell: (v: unknown) => void }>();

  pin(by: ReviewerId, raws: Raw[]): void {
    for (const raw of raws) this.pins.push({ by, raw });
  }
  /** Says plainly what could not be judged, and why. */
  leave(by: ReviewerId, what: string, why: string, broke = false): void {
    this.unjudged.push({ by, what, why, ...(broke ? { broke } : {}) });
  }
  note(by: ReviewerId, what: string): void {
    this.looked[by].push(what);
  }
  #fact(key: string) {
    let f = this.#facts.get(key);
    if (!f) {
      let tell!: (v: unknown) => void;
      const promise = new Promise((r) => {
        tell = r;
      });
      f = { promise, tell };
      this.#facts.set(key, f);
    }
    return f;
  }
  tell<K extends keyof Shared>(key: K, value: Shared[K]): void {
    this.#fact(key).tell(value);
  }
  ask<K extends keyof Shared>(key: K): Promise<Shared[K]> {
    return this.#fact(key).promise as Promise<Shared[K]>;
  }
}
