import type { Review } from '../types.ts';
export const page = (r: Review): string => `<!doctype html><title>${r.title}</title>`;
