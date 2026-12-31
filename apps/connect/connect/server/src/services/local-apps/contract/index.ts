import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { AppAbout } from '@kestack/connect-contracts/connect';
import type { FoundFolder } from '@kestack/connect-contracts/connect-server/for-connect-ui';

export class BuildFailed extends Data.TaggedError('BuildFailed')<{
  readonly message: string;
}> {}

export class NotMade extends Data.TaggedError('NotMade')<{
  readonly message: string;
}> {}

export class LocalApps extends Context.Service<
  LocalApps,
  {
    readonly made: Effect.Effect<ReadonlyArray<FoundFolder>, NotMade>;
    readonly placeFor: (id: string) => Effect.Effect<string, NotMade>;
    readonly create: (app: AppAbout) => Effect.Effect<string, NotMade>;
    readonly build: (
      wanted: BuildWanted,
    ) => Stream.Stream<BuildSaid, BuildFailed>;
    readonly ui: (serverFile: string) => Effect.Effect<string, BuildFailed>;
  }
>()('Server/service/LocalApps') {}

export interface BuildWanted {
  readonly folder: string;
  readonly into: string;
}

export interface Built {
  readonly serverSha256: string;
  readonly uiSha256: string;
  readonly size: number;
}

export type BuildSaid =
  | { readonly _tag: 'Chosen'; readonly buildsWith: string }
  | { readonly _tag: 'Line'; readonly line: string }
  | ({ readonly _tag: 'Built' } & Built);

export type { AppAbout, FoundFolder };
