// Which language is this written in? By script, and for six languages by their commonest words.
// It answers only when it is sure; short passages stay unanswered.

const SCRIPTS: [string, RegExp, string[]][] = [
  ['Cyrillic', /\p{Script=Cyrillic}/gu, ['ru', 'uk', 'bg', 'sr', 'be', 'mk', 'kk', 'ky', 'mn', 'tg']],
  ['Greek', /\p{Script=Greek}/gu, ['el', 'grc']],
  ['Arabic', /\p{Script=Arabic}/gu, ['ar', 'fa', 'ur', 'ps', 'ckb', 'sd', 'ug']],
  ['Hebrew', /\p{Script=Hebrew}/gu, ['he', 'yi', 'iw']],
  ['Devanagari', /\p{Script=Devanagari}/gu, ['hi', 'mr', 'ne', 'sa']],
  ['Tamil', /\p{Script=Tamil}/gu, ['ta']],
  ['Thai', /\p{Script=Thai}/gu, ['th']],
  ['Hangul', /\p{Script=Hangul}/gu, ['ko']],
  ['Han or Kana', /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu, ['zh', 'ja', 'yue', 'ko']],
];

const WORDS: Record<string, string> = {
  en: 'the and of to is in that it for you with are this on be have from not your they we by or can when will which an was as',
  fr: 'le la les des et est une un pour dans que qui sur avec vous nous pas plus ce cette sont aux du au ne il elle mais je votre été être',
  de: 'der die das und ist ein eine zu den mit von für auf nicht sie wir ich es dem im sich auch werden oder bei wird sind einen',
  es: 'el la los las de y que en un una es para con por no se su del al más como pero sus este esta son está lo usted',
  it: 'il la le di e che un una per con non sono è del della dei nel alla più come questo questa anche gli si ma al ha',
  pt: 'o a os as de e que um uma para com não por se da do dos das em no na mais como mas seu sua são é ao você',
  nl: 'de het een en van is dat in op te voor met zijn niet aan er ook als maar door bij wordt deze naar uw wij je',
};
const SETS = Object.entries(WORDS).map(([l, w]) => [l, new Set(w.split(' '))] as const);

export interface Guess {
  codes: string[];
  label: string;
  why: string;
}

export function guess(text: string): Guess | null {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  for (const [label, re, codes] of SCRIPTS) {
    const n = text.match(re)?.length ?? 0;
    if (n >= 3 && n > letters * 0.6) return { codes, label, why: `${n} of ${letters} letters are ${label}` };
  }
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (words.length < 5) return null;
  const hits = SETS.map(([l, set]) => ({ l, n: words.filter((w) => set.has(w)).length, kinds: new Set(words.filter((w) => set.has(w))).size })).sort(
    (a, b) => b.n - a.n,
  );
  const [first, second] = [hits[0]!, hits[1]!];
  if (first.kinds < 3 || first.n < words.length * 0.2 || first.n < second.n * 1.5) return null;
  return { codes: [first.l], label: first.l, why: `${first.n} of ${words.length} words are common ${first.l} words` };
}
