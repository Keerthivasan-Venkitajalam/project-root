import type { Browser } from 'playwright-core';
import { launch } from '../src/stage/browser.ts';

let one: Promise<Browser> | undefined;
/** One browser for a whole test file. */
export const browser = () => {
  one ??= launch();
  return one;
};
export const quit = async () => {
  await (await one)?.close();
  one = undefined;
};
