// Colour arithmetic. Pure, used in the page and outside it.

export type Rgba = readonly [number, number, number, number]; // 0-255, alpha 0-1
export type Rgb = readonly [number, number, number];

/** Computed colours: rgb(), rgba() and the color(srgb …) form that color-mix() resolves to. Anything else is null. */
export function parseColour(css: string): Rgba | null {
  if (css === 'transparent') return [0, 0, 0, 0];
  const m = /^(rgba?|color)\((.+)\)$/.exec(css.trim());
  if (!m) return null;
  let body = m[2]!.trim();
  let scale = 1;
  if (m[1] === 'color') {
    if (!body.startsWith('srgb ')) return null;
    body = body.slice(5);
    scale = 255;
  }
  const n = body.split(/[\s,/]+/).map((p) => (p.endsWith('%') ? Number.parseFloat(p) / 100 : Number.parseFloat(p)));
  if (n.length < 3 || n.slice(0, 3).some(Number.isNaN)) return null;
  return [n[0]! * scale, n[1]! * scale, n[2]! * scale, n[3] === undefined || Number.isNaN(n[3]) ? 1 : n[3]];
}

/** `top` over an opaque `under`. */
export function over(top: Rgba, under: Rgb): Rgb {
  const a = top[3];
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a)];
}

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const unlin = (v: number) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, c * 255));
};

/** Relative luminance, WCAG 2.2. */
export const luminance = (c: Rgb) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);

/** Contrast ratio, WCAG 2.2: 1 to 21. */
export function contrast(a: Rgb, b: Rgb): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function lab(c: Rgb): Rgb {
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIEDE2000 colour difference between two Lab colours (Sharma, Wu, Dalal 2005). */
export function deltaE(p: Rgb, q: Rgb): number {
  const rad = Math.PI / 180;
  const [L1, a1, b1] = p;
  const [L2, a2, b2] = q;
  const cm7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7;
  const g = 0.5 * (1 - Math.sqrt(cm7 / (cm7 + 25 ** 7)));
  const c1 = Math.hypot(a1 * (1 + g), b1);
  const c2 = Math.hypot(a2 * (1 + g), b2);
  const hue = (b: number, a: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const h1 = hue(b1, a1 * (1 + g));
  const h2 = hue(b2, a2 * (1 + g));
  let dh = c1 * c2 === 0 ? 0 : h2 - h1;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * rad);
  const L = (L1 + L2) / 2;
  const C = (c1 + c2) / 2;
  let H = h1 + h2;
  if (c1 * c2 !== 0) H = Math.abs(h1 - h2) <= 180 ? H / 2 : H < 360 ? (H + 360) / 2 : (H - 360) / 2;
  const T = 1 - 0.17 * Math.cos((H - 30) * rad) + 0.24 * Math.cos(2 * H * rad) + 0.32 * Math.cos((3 * H + 6) * rad) - 0.2 * Math.cos((4 * H - 63) * rad);
  const sl = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const sc = 1 + 0.045 * C;
  const sh = 1 + 0.015 * C * T;
  const c7 = C ** 7;
  const rt = -2 * Math.sqrt(c7 / (c7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((H - 275) / 25) ** 2)) * rad);
  const [l, c, h] = [(L2 - L1) / sl, (c2 - c1) / sc, dH / sh];
  return Math.sqrt(l * l + c * c + h * h + rt * c * h);
}

export type Vision = 'protanopia' | 'deuteranopia' | 'tritanopia';

// Machado, Oliveira, Fernandes 2009, severity 1.0, applied to linear light.
const CVD: Record<Vision, readonly number[]> = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};

/** The colour as someone with this colour blindness sees it. */
export function seenWith(v: Vision, c: Rgb): Rgb {
  const m = CVD[v];
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])];
  return [unlin(m[0]! * r + m[1]! * g + m[2]! * b), unlin(m[3]! * r + m[4]! * g + m[5]! * b), unlin(m[6]! * r + m[7]! * g + m[8]! * b)];
}

export const hex = (c: Rgb) =>
  `#${[c[0], c[1], c[2]]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
export const round = (n: number, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits;
/** Contrast is rounded down, so that 4.49 never reads as a pass. */
export const ratio = (n: number) => Math.floor(n * 100 + 1e-9) / 100;
