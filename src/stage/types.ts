// A stage is a page on the wall: the one place where the reviewers touch it.

import type { ProbeName, Probes } from '../page/index.ts';
import type { Rect } from '../types.ts';

export interface Pixels {
  w: number;
  h: number;
  /** RGBA, row by row. */
  data: Uint8Array;
}

export interface State {
  width?: number;
  height?: number;
  sheet?: 'spacing' | 'no-words';
  /** The browser tells the page that the person wants less motion. */
  still?: boolean;
}

type Rest<F> = F extends (win: never, ...a: infer A) => unknown ? A : never;

/** The page while one reviewer holds it. What a stage cannot do is missing, and the reviewer has to say so. */
export interface Held {
  probe<K extends ProbeName>(name: K, ...args: Rest<Probes[K]>): Promise<ReturnType<Probes[K]>>;
  /** A real key press. */
  press?(key: string): Promise<void>;
  /** Rests the real mouse on an element, or takes it out of the way. */
  hover?(selector: string | null): Promise<void>;
  wait?(ms: number): Promise<void>;
  /** What the page tried since the last time this was asked: open a window, or leave. All of it was stopped. */
  tried?(): Promise<string[]>;
  /** Pixels of a part of the window. */
  view?(box: Rect): Promise<Pixels>;
  /** Pixels of the whole page, from the top. */
  whole?(): Promise<Pixels>;
  /** Which events the element, and then what is around it, listens to. */
  listens?(selector: string): Promise<{ own: string[]; around: string[] }>;
  /** What the browser itself tells a screen reader. */
  spoken?(selector: string): Promise<{ role: string; name: string } | null>;
}

export interface Stage {
  how: 'browser' | 'frame';
  /** One reviewer at a time: sets the page up, lets the work run, and puts everything back. */
  at<T>(state: State, work: (page: Held) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  /** The same page, opened afresh. */
  again?(): Promise<Stage>;
}

export const DESK = { width: 1280, height: 800 };
export const PHONE = { width: 375, height: 812 };
/** 1280 × 1024 at 400% zoom, as WCAG 1.4.10 counts it. */
export const ZOOMED = { width: 320, height: 256 };

/** Lets work through one piece at a time, in the order it arrived. */
export function turnstile() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const mine = last.then(work, work);
    last = mine.catch(() => undefined);
    return mine;
  };
}
