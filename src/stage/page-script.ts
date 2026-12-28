// The checks as one string, ready to be put into a page. The build writes it in; from source it is made on the spot.
declare const __PAGE__: string | undefined;

let made: string | undefined;
export async function pageScript(): Promise<string> {
  if (typeof __PAGE__ !== 'undefined') return __PAGE__;
  if (!made) {
    const { buildSync } = await import('esbuild');
    const entry = new URL('../page/install.ts', import.meta.url);
    made = buildSync({
      entryPoints: [decodeURIComponent(entry.pathname).replace(/^\/([A-Za-z]:)/, '$1')],
      bundle: true,
      write: false,
      format: 'iife',
      target: 'chrome110',
    }).outputFiles[0]!.text;
  }
  return made;
}
