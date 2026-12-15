import { Effect, FileSystem, Option, Path, Schema } from 'effect';

import {
  RunsSchema,
  sizes,
  withListed,
  type ShotSize,
} from '../../../rpc/shots/contract/index.js';
import type { Happened, Saved, SavedStory } from '../contract/index.js';

const ReportSchema = Schema.Struct({
  url: Schema.String,
  stories: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      depth: Schema.Number,
      runs: RunsSchema,
    }),
  ),
});
type ReportFile = typeof ReportSchema.Type;

const noRuns = { mobile: null, desktop: null };

const REPORT = 'report.json';

const decodeReport = Schema.decodeUnknownOption(
  Schema.fromJsonString(ReportSchema),
);

const readReport = (folder: string) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const text = yield* files
      .readFileString(path.join(folder, REPORT))
      .pipe(Effect.orElseSucceed(() => ''));
    return Option.getOrNull(decodeReport(text));
  });

const nameOf = (id: string) =>
  id.slice(id.lastIndexOf('/') + 1).replaceAll('-', ' ');

const picturesIn = (folder: string, size: ShotSize) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const base = path.join(folder, size);
    const found = yield* files
      .readDirectory(base, { recursive: true })
      .pipe(Effect.orElseSucceed((): Array<string> => []));
    const pictures = found.filter((file) => file.endsWith('.png'));
    const taken = yield* Effect.forEach(
      pictures,
      (file) =>
        files.stat(path.join(base, file)).pipe(
          Effect.map(({ mtime }) =>
            Option.match(mtime, {
              onNone: () => 0,
              onSome: (at) => at.getTime(),
            }),
          ),
          Effect.orElseSucceed(() => 0),
          Effect.map((at) => [file.slice(0, -'.png'.length), at] as const),
        ),
      { concurrency: 16 },
    );
    return new Map(taken);
  });

export const readSaved = (folder: string) =>
  Effect.gen(function* () {
    const report = yield* readReport(folder);
    const mobile = yield* picturesIn(folder, 'mobile');
    const desktop = yield* picturesIn(folder, 'desktop');
    const unreported = [...new Set([...mobile.keys(), ...desktop.keys()])]
      .sort()
      .map((id) => ({
        id,
        name: nameOf(id),
        depth: id.split('/').length - 1,
        runs: noRuns,
      }));
    return {
      url: report?.url ?? null,
      stories: (report?.stories ?? unreported).map((story): SavedStory => ({
        ...story,
        takenAt: {
          mobile: mobile.get(story.id) ?? null,
          desktop: desktop.get(story.id) ?? null,
        },
      })),
    } satisfies Saved;
  });

const writeReport = (folder: string, report: ReportFile) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* files.makeDirectory(folder, { recursive: true });
    yield* files.writeFileString(
      path.join(folder, REPORT),
      `${JSON.stringify(report, null, 2)}\n`,
    );
  }).pipe(Effect.ignore);

export const makeReport = (folder: string, url: string, whole: boolean) =>
  Effect.gen(function* () {
    const before = yield* readReport(folder);
    let stories: ReportFile['stories'] = before?.stories ?? [];
    let listed = false;
    const hear = (happened: Happened) => {
      if (happened._tag === 'Listed') {
        const runs = new Map(stories.map(({ id, runs }) => [id, runs]));
        const now = happened.stories.map((story) => ({
          ...story,
          runs: runs.get(story.id) ?? noRuns,
        }));
        stories = whole ? now : withListed(stories, now);
        listed = true;
        return;
      }
      stories = stories.map((story) =>
        story.id === happened.story
          ? { ...story, runs: { ...story.runs, [happened.size]: happened.run } }
          : story,
      );
    };
    return {
      hear,
      write: Effect.suspend(() =>
        listed ? writeReport(folder, { url, stories }) : Effect.void,
      ),
    };
  });

export const pictureAt = (folder: string, size: ShotSize, story: string) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    if (!sizes.includes(size)) return null;
    const base = path.join(folder, size);
    const file = path.resolve(base, `${story}.png`);
    if (!file.startsWith(`${base}${path.sep}`)) return null;
    const there = yield* files
      .exists(file)
      .pipe(Effect.orElseSucceed(() => false));
    return there ? file : null;
  });
