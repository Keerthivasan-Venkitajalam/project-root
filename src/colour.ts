// Colour arithmetic. Pure, used in the page and outside it.

export type Rgba = readonly [number, number, number, number]; // 0-255, alpha 0-1
export type Rgb = readonly [number, number, number];

type Three = readonly [number, number, number];
const times = (m: readonly Three[], [a, b, c]: Three): Three => [
  m[0]![0] * a + m[0]![1] * b + m[0]![2] * c,
  m[1]![0] * a + m[1]![1] * b + m[1]![2] * c,
  m[2]![0] * a + m[2]![1] * b + m[2]![2] * c,
];

/** oklab to linear sRGB, by Björn Ottosson. */
function fromOklab([l, a, b]: Three): Three {
  const cube = (x: number) => x ** 3;
  const lms = [
    cube(l + 0.3963377774 * a + 0.2158037573 * b),
    cube(l - 0.1055613458 * a - 0.0638541728 * b),
    cube(l - 0.0894841775 * a - 1.291485548 * b),
  ] as const;
  return times(
    [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ],
    lms,
  );
}
/** CIE lab (D50) to linear sRGB, as in CSS Color 4. */
function fromLab([l, a, b]: Three): Three {
  const y = (l + 16) / 116;
  const f = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  return times(
    [
      [3.1341359, -1.6172206, -0.4906986],
      [-0.9787684, 1.9161415, 0.033454],
      [0.0719453, -0.2289914, 1.4052427],
    ],
    [0.9642956 * f(a / 500 + y), f(y), 0.8251046 * f(y - b / 200)],
  );
}
const P3: readonly Three[] = [
  [1.2249401, -0.2249404, 0],
  [-0.0420569, 1.0420571, 0],
  [-0.0196376, -0.0786361, 1.0982735],
];
const turn = ([l, c, h]: Three): Three => [l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];

/** Every form a browser gives a computed colour in, as sRGB. What a screen cannot show is cut at its edge. Unknown forms are null. */
export function parseColour(css: string): Rgba | null {
  if (css === 'transparent') return [0, 0, 0, 0];
  const m = /^(rgba?|color|oklab|oklch|lab|lch)\((.+)\)$/.exec(css.trim());
  if (!m) return null;
  const parts = m[2]!.trim().split(/[\s,/]+/);
  const form = m[1] === 'color' ? parts.shift()! : m[1]!;
  const n = parts.map((p) => (p === 'none' ? 0 : p.endsWith('%') ? Number.parseFloat(p) / 100 : Number.parseFloat(p)));
  if (n.length < 3 || n.slice(0, 3).some(Number.isNaN)) return null;
  const c: Three = [n[0]!, n[1]!, n[2]!];
  const alpha = n[3] === undefined || Number.isNaN(n[3]) ? 1 : n[3];
  const light = (v: Three): Rgba => [unlin(v[0]), unlin(v[1]), unlin(v[2]), alpha];
  if (form.startsWith('rgb')) return [c[0], c[1], c[2], alpha];
  if (form === 'srgb') return [c[0] * 255, c[1] * 255, c[2] * 255, alpha];
  if (form === 'srgb-linear') return light(c);
  if (form === 'display-p3') return light(times(P3, [lin(c[0] * 255), lin(c[1] * 255), lin(c[2] * 255)]));
  if (form === 'oklab') return light(fromOklab(c));
  if (form === 'oklch') return light(fromOklab(turn(c)));
  if (form === 'lab') return light(fromLab(c));
  if (form === 'lch') return light(fromLab(turn(c)));
  return null;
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
