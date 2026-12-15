import { Schema } from 'effect';

export const sizes = ['mobile', 'desktop'] as const;

export const ShotSizeSchema = Schema.Literals(sizes);
export type ShotSize = typeof ShotSizeSchema.Type;

export const RunSchema = Schema.Struct({
  steps: Schema.Array(
    Schema.Struct({
      story: Schema.String,
      label: Schema.String,
      ok: Schema.Boolean,
      reason: Schema.NullOr(Schema.String),
    }),
  ),
  failure: Schema.NullOr(Schema.String),
}).annotate({
  title: 'Run',
  description:
    'What playing one Story said: every step on the way to it and whether it worked, and why it failed, if it did.',
});
export type Run = typeof RunSchema.Type;

export const RunsSchema = Schema.Struct({
  mobile: Schema.NullOr(RunSchema),
  desktop: Schema.NullOr(RunSchema),
});

const Named = {
  id: Schema.String,
  name: Schema.String,
  depth: Schema.Number,
};

export const StoryShotsSchema = Schema.Struct({
  ...Named,
  runs: RunsSchema,
  pictures: Schema.Struct({
    mobile: Schema.NullOr(Schema.String),
    desktop: Schema.NullOr(Schema.String),
  }),
}).annotate({
  title: 'Story Shots',
  description:
    "One Story of a Kabuki app, the URLs of its saved pictures, and what its last Run said. A picture's URL changes when the picture does.",
});
export type StoryShots = typeof StoryShotsSchema.Type;

export const LookedSchema = Schema.Struct({
  onDisk: Schema.Boolean,
  url: Schema.NullOr(Schema.String),
  stories: Schema.Array(StoryShotsSchema),
}).annotate({
  title: 'Looked',
  description:
    'The pictures a Package holds in its .shots folder. `onDisk` is false for a branch that is not checked out, which holds none; `url` is where the app ran when they were last taken.',
});
export type Looked = typeof LookedSchema.Type;

export const ShotEventSchema = Schema.TaggedUnion({
  Listed: { stories: Schema.Array(Schema.Struct(Named)) },
  Taken: {
    story: Schema.String,
    size: ShotSizeSchema,
    picture: Schema.String,
    run: RunSchema,
  },
  Missed: {
    story: Schema.String,
    size: ShotSizeSchema,
    run: RunSchema,
  },
}).annotate({
  title: 'Shot Event',
  description:
    'What happens as pictures are taken: the Stories to play are known, a picture is saved, or a Story gave none.',
});
export type ShotEvent = typeof ShotEventSchema.Type;

export class ShotsError extends Schema.TaggedError<ShotsError>('ShotsError')(
  'ShotsError',
  { message: Schema.String },
) {}

export const withListed = <A extends { readonly id: string }>(
  before: ReadonlyArray<A>,
  found: ReadonlyArray<A>,
): ReadonlyArray<A> => {
  const fresh = new Map(found.map((story) => [story.id, story]));
  const all = before.map((story) => fresh.get(story.id) ?? story);
  found.forEach((story, index) => {
    if (all.includes(story)) return;
    const previous = found[index - 1];
    all.splice(
      previous === undefined ? all.length : all.indexOf(previous) + 1,
      0,
      story,
    );
  });
  return all;
};

export const SHOT_PATH = '/rpc/monoverse/shot';

export interface ShotAt {
  readonly root: string;
  readonly branch: string | null;
  readonly path: string;
}

export const shotUrl = (
  { root, branch, path }: ShotAt,
  size: ShotSize,
  story: string,
  takenAt: number,
): string =>
  `${SHOT_PATH}?${new URLSearchParams({
    root,
    ...(branch === null ? {} : { branch }),
    path,
    size,
    story,
    at: String(takenAt),
  })}`;
