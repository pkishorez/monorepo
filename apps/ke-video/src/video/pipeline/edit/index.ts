/*
 * The arithmetic of a short video, with no files and no programs: where the
 * audio is cut into pieces for listening, how words become sentences, the
 * plan of what is kept and why the rest goes, where a moment of the
 * original lands in the short video, and what a clip of one cut shows.
 */
export { pieces, quietest, sampleCutter, toFloat } from './audio.ts';
export { clipPlan } from './clip.ts';
export { batches, frames, PAUSE_LIMITS, plan, totals } from './plan.ts';
export { lines, sentences, shortTime, trimmed } from './words.ts';

export type { ClipPlan } from './clip.ts';
export type { Cut, Plan } from './plan.ts';
export type { Sentence, Word } from './words.ts';
