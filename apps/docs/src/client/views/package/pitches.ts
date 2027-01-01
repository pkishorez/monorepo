import type { Pitch } from '../shared/landing/index.ts';
import { stdToolkitPitch } from './std-toolkit/landing/index.ts';

const PITCHES: ReadonlyMap<string, Pitch> = new Map([
  ['std-toolkit', stdToolkitPitch],
]);

export const pitchFor = (name: string) => PITCHES.get(name);
