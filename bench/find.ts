/** Runs in the page: is this element inside <main>, around it, or the page itself? */
export function find(at: string): boolean {
  let root: Document | ShadowRoot | null = document;
  let el: Element | null = null;
  try {
    for (const part of at.split(' >> ')) {
      el = root?.querySelector(part) ?? null;
      root = el?.shadowRoot ?? null;
    }
  } catch {
    return false;
  }
  if (!el) return false;
  if (['html', 'head', 'body', 'title', 'meta'].includes(el.localName)) return true;
  const main = document.querySelector('main');
  return !main || main.contains(el) || el.contains(main);
}
