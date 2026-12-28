// Style, letters and script of a report as text. The build writes them in; from source they are made on the spot.

export interface Assets {
  css: string;
  js: string;
}
declare const __REPORT__: Assets | undefined;

export async function assets(): Promise<Assets> {
  if (typeof __REPORT__ !== 'undefined') return __REPORT__;
  const { reportAssets } = (await import(new URL('../../scripts/assets.mjs', import.meta.url).href)) as { reportAssets: () => Assets };
  return reportAssets();
}
