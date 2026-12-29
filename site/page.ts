// What the page does besides reviewing: starts the studio, jumps into the film, copies commands.

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** The studio needs a real graphics card and somebody who does not mind movement. Everybody else sees pictures of it. */
async function studio(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#studio');
  if (!canvas || calm.matches) return;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return;
  // Without a graphics card some browsers imitate one, and say so only here. That would stop the whole page.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return;
  try {
    const { open } = await import('./studio.ts');
    await open(canvas, calm);
  } catch (e) {
    canvas.hidden = true;
    document.documentElement.classList.remove('live');
    console.warn('The studio stays dark:', e);
  }
}

export function start(): void {
  void studio();

  // "In the film" starts it at that scene.
  const film = document.querySelector<HTMLVideoElement>('.film video');
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-second]')) {
    b.hidden = false;
    b.addEventListener('click', () => {
      if (!film) return;
      const go = () => {
        film.currentTime = Number(b.dataset.second);
        void film.play();
      };
      film.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
      film.focus({ preventScroll: true });
      if (film.readyState > 0) go();
      else {
        film.addEventListener('loadedmetadata', go, { once: true });
        film.preload = 'metadata';
        film.load();
      }
    });
  }

  for (const box of document.querySelectorAll<HTMLElement>('.cmd')) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'copy', textContent: 'Copy' });
    b.setAttribute('aria-label', `Copy: ${box.dataset.what ?? 'the command'}`);
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(box.querySelector('code')!.textContent!);
        b.textContent = 'Copied';
      } catch {
        b.textContent = 'Select it by hand';
      }
      setTimeout(() => {
        b.textContent = 'Copy';
      }, 6000);
    });
    box.append(b);
  }
}
