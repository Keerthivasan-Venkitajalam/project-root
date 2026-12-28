import type { Board } from '../board.ts';
import { contrast, hex, ratio, type Rgb } from '../colour.ts';
import { needs } from '../contrast.ts';
import type { TextFact } from '../page/use.ts';
import type { RuleId } from '../rules.ts';
import type { Stage } from '../stage/types.ts';
import type { Finding, Opinion, Raw, ReviewerId } from '../types.ts';

const kept = new WeakMap<Stage, Map<string, Promise<unknown>>>();
/** The same measurement is taken once for each page, however many findings ask for it. */
export function once<T>(stage: Stage, key: string, work: () => Promise<T>): Promise<T> {
  let m = kept.get(stage);
  if (!m) {
    m = new Map();
    kept.set(stage, m);
  }
  if (!m.has(key)) m.set(key, work());
  return m.get(key) as Promise<T>;
}

/** A second opinion on a finding that sits in one place. Null means this reviewer has nothing to measure. */
export type Answer = (stage: Stage, finding: Finding) => Promise<Omit<Opinion, 'by'> | null>;

export interface Reviewer {
  id: ReviewerId;
  name: string;
  /** What this one looks at, in a line. */
  about: string;
  review(stage: Stage, board: Board): Promise<void>;
  answers: Partial<Record<RuleId, Answer>>;
}

export function lowContrast(t: TextFact, c: number, front: Rgb, behind: Rgb, how: string): Raw {
  const need = needs(t);
  return {
    rule: 'contrast',
    place: t.place,
    measured: `${ratio(c)}:1, ${hex(front)} on ${hex(behind)}, ${t.size} px${how}`,
    limit: `${need}:1${t.large ? ' for large text' : ''}`,
    fix: suggest(front, behind, need),
    group: `${hex(t.colour)} ${need}`,
    weight: c < (t.large ? 2 : 3) ? 'stops' : 'slows',
  };
}

/** The nearest shade of the same colour that passes, going darker or lighter. */
export function suggest(front: Rgb, behind: Rgb, need: number): string {
  for (const end of contrast([0, 0, 0], behind) >= contrast([255, 255, 255], behind) ? [0, 255] : [255, 0])
    for (let k = 1; k <= 50; k++) {
      const c = front.map((v) => Math.round(v + ((end - v) * k) / 50)) as unknown as Rgb;
      if (contrast(c, behind) >= need) return `${hex(c)} on the same background gives ${ratio(contrast(c, behind))}:1.`;
    }
  return 'Change the background as well: no shade of this colour passes on it.';
}
