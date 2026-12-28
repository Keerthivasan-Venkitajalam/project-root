// Makes a wall work: sheets lift, and a finding shows its marks. Used in the report and on the website.

export function wire(root: ParentNode & Node): void {
  const pinned = () => root.querySelector<HTMLElement>('.pinned');
  const all = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
  let held: string | null = null;

  const show = (id: string | null, go = false) => {
    pinned()?.classList.toggle('picking', id !== null && all('.mark').some((m) => m.dataset.id === id));
    for (const m of all('.mark, .finding')) m.classList.toggle('on', m.dataset.id === id);
    if (id === null || !go) return;
    const view = root.querySelector<HTMLElement>('.view');
    const mark = all('.mark').find((m) => m.dataset.id === id);
    if (!view || !mark) return;
    const [v, m] = [view.getBoundingClientRect(), mark.getBoundingClientRect()];
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (m.top < v.top + 24 || m.bottom > v.bottom - 24) view.scrollBy({ top: m.top - v.top - v.height / 3, behavior: still ? 'auto' : 'smooth' });
  };
  root.addEventListener('click', (e) => {
    const t = e.target as Element;
    const tab = t.closest<HTMLElement>('.tab');
    if (tab) {
      const on = tab.getAttribute('aria-pressed') !== 'true';
      tab.setAttribute('aria-pressed', String(on));
      for (const s of all('.trace')) if (s.dataset.sheet === tab.dataset.sheet) s.classList.toggle('off', !on);
      return;
    }
    // A number on the page opens its line in the list. The list does the same for the keyboard.
    const id = t.closest<HTMLElement>('.tag')?.closest<HTMLElement>('.mark')?.dataset.id;
    const line = id && all('.finding').find((f) => f.dataset.id === id);
    if (!line) return;
    const d = line.querySelector('details')!;
    d.open = true;
    d.querySelector('summary')!.focus();
  });
  root.addEventListener(
    'toggle',
    (e) => {
      const d = e.target as HTMLDetailsElement;
      const id = d.closest<HTMLElement>('.finding')?.dataset.id;
      if (!id) return;
      if (d.open) {
        held = id;
        for (const o of all('.finding details[open]')) if (o !== d) (o as HTMLDetailsElement).open = false;
      } else if (held === id) held = null;
      show(held, d.open);
    },
    true,
  );
  const over = (e: Event) => show((e.target as Element).closest<HTMLElement>('.finding')?.dataset.id ?? held);
  root.addEventListener('pointerover', over);
}

/** Tells the marks how small the page is shown, so that a pen stays as thick as a pen. */
export function scale(pinned: HTMLElement, width: number): void {
  const set = () => pinned.style.setProperty('--k', String(Math.max(0.1, pinned.clientWidth / width)));
  new ResizeObserver(set).observe(pinned);
  set();
}
