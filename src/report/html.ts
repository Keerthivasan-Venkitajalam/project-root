import type { Review } from '../types.ts';
import { text } from './text.ts';
export const page = (r: Review): string => `<!doctype html><title>${r.title}</title><pre>${text(r).replace(/</g, '&lt;')}</pre>`;
