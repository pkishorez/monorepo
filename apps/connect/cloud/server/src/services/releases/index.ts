import { Context, Effect, Layer, Schema } from 'effect';

const ReleaseList = Schema.Struct({
  connect: Schema.NonEmptyArray(
    Schema.Struct({
      version: Schema.String,
      path: Schema.String,
      sha256: Schema.String,
      needsLauncher: Schema.String,
      provides: Schema.Record(Schema.String, Schema.String),
    }),
  ),
  launcher: Schema.Struct({ version: Schema.String }),
});

export class Releases extends Context.Service<
  Releases,
  {
    readonly latestConnect: Effect.Effect<ConnectRelease>;
    readonly everyConnect: Effect.Effect<ReadonlyArray<ConnectRelease>>;
    readonly connect: (version: string) => Effect.Effect<ConnectRelease | null>;
  }
>()('Cloud/service/Releases') {}

export const releasesLayer = (
  list: Effect.Effect<ReleaseList>,
  site: string,
) => {
  const releases = Effect.map(list, ({ connect }) =>
    connect.map(({ path, ...release }): ConnectRelease => ({
      ...release,
      url: new URL(path, site).href,
    })),
  );
  return Layer.succeed(Releases)({
    latestConnect: Effect.map(releases, ([newest]) => newest!),
    everyConnect: releases,
    connect: (version) =>
      Effect.map(
        releases,
        (all) => all.find((release) => release.version === version) ?? null,
      ),
  });
};

export const readReleaseList = (text: string) =>
  Effect.orDie(
    Schema.decodeUnknownEffect(Schema.fromJsonString(ReleaseList))(text),
  );

export type ReleaseList = typeof ReleaseList.Type;

export interface ConnectRelease {
  readonly version: string;
  readonly url: string;
  readonly sha256: string;
  readonly needsLauncher: string;
  readonly provides: { readonly [contract: string]: string };
}
