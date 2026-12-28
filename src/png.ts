// Just enough PNG: read what the browser's screenshot gives (8 bit RGB or RGBA), and write a crop.

import { deflateSync, inflateSync } from 'node:zlib';
import type { Pixels } from './stage/types.ts';

export function readPng(file: Buffer): Pixels {
  let at = 8;
  let [w, h, n] = [0, 0, 4];
  const parts: Buffer[] = [];
  while (at < file.length) {
    const size = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      if (body[8] !== 8 || (body[9] !== 2 && body[9] !== 6) || body[12] !== 0) throw new Error('This PNG is not 8 bit RGB or RGBA');
      n = body[9] === 6 ? 4 : 3;
    } else if (type === 'IDAT') parts.push(body);
    at += size + 12;
  }
  const rows = inflateSync(Buffer.concat(parts));
  const stride = w * n;
  const data = new Uint8Array(w * h * 4);
  let above = Buffer.alloc(stride);
  let line = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const start = y * (stride + 1);
    const filter = rows[start]!;
    for (let x = 0; x < stride; x++) {
      const a = x >= n ? line[x - n]! : 0;
      const b = above[x]!;
      const c = x >= n ? above[x - n]! : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[x] = (rows[start + 1 + x]! + add) & 255;
    }
    for (let x = 0; x < w; x++) {
      const [from, to] = [x * n, (y * w + x) * 4];
      data[to] = line[from]!;
      data[to + 1] = line[from + 1]!;
      data[to + 2] = line[from + 2]!;
      data[to + 3] = n === 4 ? line[from + 3]! : 255;
    }
    [above, line] = [line, above];
  }
  return { w, h, data };
}

const TABLE = Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc(b: Buffer): number {
  let c = 0xffffffff;
  for (const v of b) c = TABLE[(c ^ v) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, body: Buffer): Buffer {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  body.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
}

export function writePng(p: Pixels): Buffer {
  const raw = Buffer.alloc(p.h * (p.w * 3 + 1));
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) for (let k = 0; k < 3; k++) raw[y * (p.w * 3 + 1) + 1 + x * 3 + k] = p.data[(y * p.w + x) * 4 + k]!;
  const head = Buffer.alloc(13);
  head.writeUInt32BE(p.w, 0);
  head.writeUInt32BE(p.h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export const draw = (p: Pixels): string => `data:image/png;base64,${writePng(p).toString('base64')}`;
