import { Clock, Data, Effect } from 'effect';
import type { Strength, Video, VideoAssets } from '../../../../../plugin.ts';
import { Disk } from '../../../disk/contract/index.ts';
import type { DetailPatch } from '../../../library/contract/index.ts';
import { EdgeFailed } from '../../../programs/contract/index.ts';
import type { Info } from '../../../youtube/contract/index.ts';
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

export const LEARNINGS = 'learnings.md';

export const filesOf = (id: string) => {
  const work = `work/${id}`;
  const assets = `assets/${id}`;
  return {
    work,
    assets,
    download: `${work}/download`,
    info: `${work}/info.json`,
    audio: `${work}/audio.pcm`,
    silences: `${work}/silences.json`,
    pieces: `${work}/pieces`,
    words: `${work}/words.json`,
    sentences: `${work}/sentences.json`,
    claude: `${work}/claude.json`,
    plan: `${work}/plan.json`,
    cuts: `${work}/cuts.json`,
    render: `${work}/render`,
    short: `${work}/video.mp4`,
    workClips: `${work}/clips`,
    thumbnail: (extension: string) => `${assets}/thumbnail.${extension}`,
    original: `${assets}/original.mp4`,
    video: `${assets}/video.mp4`,
    transcriptMd: `${assets}/transcript.md`,
    transcriptFullMd: `${assets}/transcript-full.md`,
    summaryMd: `${assets}/summary.md`,
    clips: `${assets}/clips`,
  };
};

export type Files = ReturnType<typeof filesOf>;

export const fail = (message: string) =>
  Effect.fail(new StepFailed({ message }));

export const readJson = <A>(path: string): Effect.Effect<A, EdgeFailed, Disk> =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const text = yield* disk.readText(path);
    return yield* Effect.try({
      try: () => JSON.parse(text) as A,
      catch: EdgeFailed.failedWith(`${path} is not whole JSON`),
    });
  });

export const writeJson = (path: string, value: unknown) =>
  Effect.flatMap(Disk, (disk) =>
    disk.write(path, `${JSON.stringify(value, null, 2)}\n`),
  );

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
