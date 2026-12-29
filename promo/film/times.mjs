// Moments that both the picture and the sound need to know.
export const STOPCOUNT = 106;
/** Presses of Tab: the first eleven slowly, then faster and faster. */
export const pressAt = (i) => (i <= 11 ? 0.9 + i * 0.26 : 5.6 + 3.9 * (1 - (1 - (i - 11) / (STOPCOUNT - 11)) ** 1.0) ** 0.8);
export const RINGTIME = [4.6, 5.5, 6.4, 7.8, 9.2, 10.1, 12.2, 13.2];
