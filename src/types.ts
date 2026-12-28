export type ReviewerId = 'aesthetic' | 'flow' | 'accessibility' | 'persona';

/** What the finding does to a person: stops them, slows them down, or is only worth a look. */
export type Weight = 'stops' | 'slows' | 'look';
export type Effort = 'small' | 'medium' | 'large';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One element on the page, with enough to find it again. */
export interface Place {
  selector: string;
  html: string;
  text: string;
  rect: Rect;
  /** Set when this place measured differently from the first one. */
  value?: string;
}

/** What a check inside the page returns. It must carry a measurement: a finding without one cannot be written down. */
export interface Raw {
  rule: string;
  place: Place;
  /** The number or the fact, in words a person can check. */
  measured: string;
  /** What it was held against. */
  limit: string;
  /** The change to make, naming this element. */
  fix: string;
  /** Findings with the same rule and group are one finding in several places. */
  group: string;
  weight?: Weight;
  note?: string;
}

export interface Opinion {
  by: ReviewerId;
  verdict: 'confirms' | 'objects';
  /** How this reviewer measured it, which is never the way the first one did. */
  how: string;
  measured: string;
}

export interface Finding {
  /** Stays the same between two reviews of the same page. */
  id: string;
  rule: string;
  title: string;
  weight: Weight;
  who: string;
  by: ReviewerId[];
  measured: string;
  limit: string;
  source: string;
  fix: string;
  effort: Effort;
  places: Place[];
  opinions: Opinion[];
  note?: string;
  /** PNG of the first place, as a data URL. */
  picture?: string;
}

export interface Unjudged {
  by: ReviewerId;
  what: string;
  why: string;
  /** The reviewer broke down. The review is not complete. */
  broke?: true;
}

export interface Review {
  tool: 'critwall';
  version: string;
  page: string;
  title: string;
  when: string;
  how: 'browser' | 'frame';
  took: number;
  findings: Finding[];
  /** Said by one reviewer, contradicted by another's measurement. Not counted. */
  objected: Finding[];
  unjudged: Unjudged[];
  /** What each reviewer looked at, so silence can be told from not looking. */
  looked: Record<ReviewerId, string[]>;
  since?: Since;
  /** PNG of the whole page (or of its first part), as a data URL. */
  shot?: { src: string; w: number; h: number };
  words?: { model: string; kept: number; dropped: string[] };
}

export interface Since {
  when: string;
  fixed: { id: string; title: string; text: string }[];
  fresh: string[];
  /** Still there, with the number of places then and now. */
  still: { id: string; was: number; now: number }[];
}
