import { Effect } from 'effect';
import {
  appKey,
  connectKey,
  publishFiles,
  readReleases,
} from '../bucket/index.ts';
import type { ReleasedApp, WritableBucket } from '../bucket/index.ts';
import type { Built, BuiltApp } from './built.ts';
import { CannotPublish } from './errors.ts';
import { numberedApp, numberedConnect } from './numbered.ts';
import { publishingPlan } from './plan.ts';
import type { Publishing } from './plan.ts';

const isSent = ({ _tag }: Publishing) => _tag === 'Upload';

const said = ({ _tag, name, version }: Publishing) =>
  ({
    Upload: `${name} ${version} is published`,
    Skip: `${name} ${version} is already published`,
    Changed: `${name} ${version} is already published with other files: bump its version to publish them`,
    Refuse: `${name} ${version} is not published`,
  })[_tag];

const withApp = (
  released: ReadonlyArray<ReleasedApp>,
  { id, name, icon, description, release }: BuiltApp,
): ReadonlyArray<ReleasedApp> => {
  const versions = released.find((app) => app.id === id)?.versions ?? [];
  return [
    ...released.filter((app) => app.id !== id),
    { id, name, icon, description, versions: [release, ...versions] },
  ].sort((one, other) => one.id.localeCompare(other.id));
};

export const publish = (bucket: WritableBucket, { connect, apps }: Built) =>
  Effect.gen(function* () {
    const released = yield* readReleases(bucket);
    const plan = publishingPlan({ connect: connect.release, apps }, released);
    const all = [plan.connect, ...plan.apps];
    const refused = all.flatMap(({ why }) => why ?? []);
    if (refused.length > 0)
      return yield* new CannotPublish({ why: refused.join('\n') });
    const newApps = apps.filter((_, at) => isSent(plan.apps[at]!));
    if (all.some(isSent)) {
      yield* publishFiles(
        bucket,
        Object.fromEntries([
          ...(isSent(plan.connect)
            ? [[connectKey(connect.release), connect.file]]
            : []),
          ...newApps.flatMap(({ id, release, files }) =>
            (['server.mjs', 'ui.mjs', 'app.json'] as const).map((file) => [
              appKey(id, release.version, file),
              files[file],
            ]),
          ),
        ]),
        {
          connect: isSent(plan.connect)
            ? [connect.release, ...released.connect]
            : released.connect,
          apps: newApps.reduce(withApp, released.apps),
        },
      );
    }
    yield* Effect.forEach(
      all,
      (one) =>
        one._tag === 'Changed'
          ? Effect.logWarning(said(one))
          : Effect.logInfo(said(one)),
      { discard: true },
    );
    return plan;
  });

export const publishPreview = (
  bucket: WritableBucket,
  { connect, apps }: Built,
) =>
  Effect.flatMap(readReleases(bucket), (released) =>
    publish(bucket, {
      connect: numberedConnect(connect, released.connect),
      apps: apps.map((app) => numberedApp(app, released.apps)),
    }),
  );

export const publishForStage = (
  stage: string,
  bucket: WritableBucket,
  built: Built,
) =>
  stage === 'prod' ? publish(bucket, built) : publishPreview(bucket, built);
