import { Layer } from 'effect';
import { realClaude } from './claude/real.ts';
import type { Disk } from './disk/contract.ts';
import { diskFromEnv } from './disk/real.ts';
import { realMachine } from './machine/real.ts';
import { realMedia } from './media/real/index.ts';
import { sherpa } from './speech/real/index.ts';
import { realYouTube } from './youtube/real.ts';

export const realEdgesOn = <E>(disk: Layer.Layer<Disk, E>) =>
  Layer.mergeAll(
    realYouTube,
    realMedia,
    realClaude,
    sherpa(),
    realMachine,
  ).pipe(Layer.provideMerge(disk));

export const realEdges = realEdgesOn(diskFromEnv);
