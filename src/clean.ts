// Text from a reviewed page ends up in a terminal, a report and a coding agent. It may say anything, but it may not steer them.

/** Control characters, which a terminal obeys, and the marks that make text read in another order than it is written. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: these are the ones to take out
const STEERING = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

/** The same value with every text in it cleaned. */
export function clean<T>(value: T): T {
  if (typeof value === 'string') return value.replace(STEERING, '') as T;
  if (Array.isArray(value)) return value.map(clean) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v)])) as T;
  return value;
}
