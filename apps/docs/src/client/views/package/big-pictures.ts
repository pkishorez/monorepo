import type { BigPictureParts } from '../shared/big-picture/index.ts';
import { stdToolkit } from './std-toolkit/big-picture/index.ts';

const BIG_PICTURES: ReadonlyMap<string, BigPictureParts> = new Map([
  ['std-toolkit', stdToolkit],
]);

export const bigPictureFor = (name: string) => BIG_PICTURES.get(name);
export const hasBigPicture = (name: string) => BIG_PICTURES.has(name);
