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
import { numbered } from './numbered.ts';
import { publishingPlan } from './plan.ts';
import type { Publishing } from './plan.ts';

const isSent = ({ _tag }: Publishing) =>
  _tag === 'Upload' || _tag === 'Replace';

const said = ({ _tag, name, version }: Publishing) =>
  ({
    Upload: `${name} ${version} is published`,
    Replace: `${name} ${version} is published again, with other files`,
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
      const { version } = connect.release;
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
          connect: [
            connect.release,
            ...released.connect.filter((one) => one.version !== version),
          ],
          apps: newApps.reduce(withApp, released.apps),
        },
      );
    }
    yield* Effect.forEach(all, (one) => Effect.logInfo(said(one)), {
      discard: true,
    });
    return plan;
  });

export const publishLocally = (
  bucket: WritableBucket,
  { connect, apps }: Built,
) =>
  Effect.flatMap(readReleases(bucket), (released) =>
    publish(bucket, {
      connect,
      apps: apps.map((app) => numbered(app, released.apps)),
    }),
  );
