// Entry of the file that is put into a page by the browser stage.
import { PROBES } from './index.ts';
import type { Win } from './dom.ts';

(globalThis as unknown as { __critwall: unknown }).__critwall = (name: keyof typeof PROBES, args: unknown[]) =>
  (PROBES[name] as (win: Win, ...a: unknown[]) => unknown)(window as Win, ...args);
