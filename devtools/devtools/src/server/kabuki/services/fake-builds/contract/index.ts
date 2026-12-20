import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';

import type { Where } from '../../../../rpc/contract/index.js';

export class BuildRefused extends Data.TaggedError('BuildRefused')<{
  readonly message: string;
}> {}

export class FakeBuilds extends Context.Service<FakeBuilds, FakeBuildsShape>()(
  'FakeApps/service/FakeBuilds',
) {}

export interface Buildable {
  readonly folder: string;
  readonly name: string;
}

export type BuildEvent =
  | { readonly _tag: 'Output'; readonly line: string }
  | { readonly _tag: 'Built'; readonly files: string };

export interface Kept {
  readonly files: string;
  readonly builtAt: number;
}

export interface FakeBuildsShape {
  readonly find: (folder: string) => Effect.Effect<Buildable, BuildRefused>;
  readonly resolve: (folder: string) => Effect.Effect<string>;
  readonly where: (folder: string) => Effect.Effect<Where>;
  readonly build: (options: {
    readonly folder: string;
    readonly id: string;
    readonly base: string;
  }) => Stream.Stream<BuildEvent, BuildRefused>;
  readonly built: (id: string) => Effect.Effect<Kept | undefined>;
  readonly discard: (id: string) => Effect.Effect<void>;
}
