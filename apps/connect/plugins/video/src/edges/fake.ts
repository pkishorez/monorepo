import { type Duration, Layer } from 'effect';
import { fakeClaude } from './claude/fake.ts';
import type { Disk } from './disk/contract.ts';
import { memoryDisk } from './disk/fake.ts';
import type { Tool } from './machine/contract.ts';
import { fakeMachine } from './machine/fake.ts';
import { fakeMedia } from './media/fake.ts';
import { fakeSpeech } from './speech/fake.ts';
import { fakeYouTube } from './youtube/fake.ts';

export interface FakeOptions {
  readonly beat?: Duration.Input;
  readonly disk?: Layer.Layer<Disk>;
  readonly missing?: ReadonlyArray<Tool>;
  readonly cookies?: boolean;
  readonly speechInstalled?: boolean;
}

const BEAT = '150 millis';

export const fakeEdges = (options: FakeOptions = {}) => {
  const beat = options.beat ?? BEAT;
  return Layer.mergeAll(
    fakeYouTube(beat),
    fakeMedia(beat),
    fakeClaude(beat),
    fakeSpeech(beat, options.speechInstalled ?? false),
    fakeMachine(beat, options.missing ?? [], options.cookies ?? false),
  ).pipe(Layer.provideMerge(options.disk ?? memoryDisk()));
};
