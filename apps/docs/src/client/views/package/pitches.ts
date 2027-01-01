import type { Pitch } from './landing/index.ts';
import { stdToolkitPitch } from './std-toolkit/pitch.ts';

const PITCHES: ReadonlyMap<string, Pitch> = new Map([
  ['std-toolkit', stdToolkitPitch],
]);

export const pitchFor = (name: string) => PITCHES.get(name);
