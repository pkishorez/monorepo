import { Clock, Data, Effect } from 'effect';
import type {
  Strength,
  Video,
  VideoAssets,
} from '../../../../../../../../../../../contract/index.ts';
import { Disk } from '../../../../../../../../../../services/disk/contract/index.ts';
import type { Info } from '../../../../../../../../../../services/youtube/contract/index.ts';
import {
  type DetailPatch,
  filesOf,
} from '../../../../../../../../../logic/shared/index.ts';
import { readJson, writeJson } from '../../../../../logic/shared/index.ts';
import type { About } from '../text/prompts.ts';
import { learn } from '../text/replies.ts';

export class StepFailed extends Data.TaggedError('StepFailed')<{
  readonly message: string;
}> {}

export type JobPatch = Partial<
  Pick<Video, 'title' | 'channel' | 'duration' | 'result'>
> & { readonly assets?: Partial<VideoAssets> };

export interface Job {
  readonly id: string;
  readonly url: string;
  readonly strength: Strength;
  readonly say: (text: string, label?: string) => Effect.Effect<void>;
  readonly progress: (fraction: number, text?: string) => Effect.Effect<void>;
  readonly update: (patch: JobPatch) => Effect.Effect<void>;
  readonly detail: (patch: DetailPatch) => Effect.Effect<void>;
  readonly ref: (file: string) => string;
}

export { filesOf, readJson, writeJson };

export const LEARNINGS = 'learnings.md';

export const fail = (message: string) =>
  Effect.fail(new StepFailed({ message }));

export const since = (start: number) =>
  Effect.map(Clock.currentTimeMillis, (now) => (now - start) / 1000);

export const remember = (job: Job, learnings: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    if (learnings.length === 0) return;
    const disk = yield* Disk;
    const before = yield* disk
      .readText(LEARNINGS)
      .pipe(Effect.orElseSucceed(() => ''));
    const today = new Date(yield* Clock.currentTimeMillis)
      .toISOString()
      .slice(0, 10);
    const { file, added } = learn(before, learnings, job.id, today);
    if (added.length === 0) return;
    yield* disk.write(LEARNINGS, file);
    for (const text of added) yield* job.say(`learned: ${text}`);
  });

export const learnings = Effect.flatMap(Disk, (disk) =>
  disk.readText(LEARNINGS).pipe(Effect.orElseSucceed(() => '')),
);

export const aboutOf = (details: Info): About => ({
  title: details.title,
  channel: details.channel,
  description: details.description,
  chapters: details.chapters.map(({ title, start }) => ({ title, start })),
});
