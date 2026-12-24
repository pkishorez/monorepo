import { Schema } from 'effect';
import {
  AppId,
  AppVersion,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import {
  checkNeeds,
  needsMessage,
} from '@kestack/connect-contracts/compatibility';
import type {
  AppRelease,
  ConnectRelease,
  ReleasedApp,
  ReleaseList,
} from '../bucket/index.ts';
import type { BuiltApp } from './built.ts';

const numbers = (version: string) => version.split('.').map(Number);

export const isNewer = (version: string, other: string) => {
  const [left, right] = [numbers(version), numbers(other)];
  const differing = Array.from(
    { length: Math.max(left.length, right.length) },
    (_, at) => (left[at] ?? 0) - (right[at] ?? 0),
  ).find((difference) => difference !== 0);
  return (differing ?? 0) > 0;
};

const planConnect = (
  built: ConnectRelease,
  released: ReleaseList['connect'],
): Publishing => {
  const named = { name: 'Connect', version: built.version };
  if (!Schema.is(AppVersion)(built.version))
    return {
      _tag: 'Refuse',
      ...named,
      why: `Connect ${built.version} cannot be published: a version is numbers between dots`,
    };
  const same = released.find((other) => other.version === built.version);
  if (same !== undefined)
    return {
      _tag: same.sha256 === built.sha256 ? 'Skip' : 'Changed',
      ...named,
    };
  const [latest] = released;
  if (latest !== undefined && !isNewer(built.version, latest.version))
    return {
      _tag: 'Refuse',
      ...named,
      why: `Connect ${built.version} cannot be published: it is not higher than ${latest.version}, the latest`,
    };
  return { _tag: 'Upload', ...named };
};

const refusedApp = (id: string, version: string, why: string): Publishing => ({
  _tag: 'Refuse',
  name: id,
  version,
  why: `${id} ${version} cannot be published: ${why}`,
});

const whyUnfit = (
  id: string,
  { version, needs }: AppRelease,
  connect: ConnectRelease,
) => {
  const unfit = checkNeeds(needs, connect.provides).filter(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return unfit.length === 0
    ? null
    : unfit
        .map((need) =>
          needsMessage(`${id} ${version}`, `Connect ${connect.version}`, need),
        )
        .join('; ');
};

const planApp = (
  { id, release }: BuiltApp,
  built: ReadonlyArray<BuiltApp>,
  released: ReadonlyArray<ReleasedApp>,
  connect: ConnectRelease,
): Publishing => {
  const { version, sha256 } = release;
  const refuse = (why: string) => refusedApp(id, version, why);
  if (!Schema.is(AppId)(id) || !Schema.is(AppVersion)(version))
    return refuse(
      'an id is lowercase letters, digits and dashes, and a version is numbers between dots',
    );
  if (built.filter((other) => other.id === id).length > 1)
    return refuse(`more than one App package is ${id}`);
  const unfit = whyUnfit(id, release, connect);
  if (unfit !== null) return refuse(unfit);
  const versions = released.find((app) => app.id === id)?.versions ?? [];
  const same = versions.find((other) => other.version === version);
  if (same !== undefined)
    return {
      _tag:
        same.sha256['server.mjs'] === sha256['server.mjs'] &&
        same.sha256['ui.mjs'] === sha256['ui.mjs']
          ? 'Skip'
          : 'Changed',
      name: id,
      version,
    };
  const [latest] = versions;
  return latest !== undefined && !isNewer(version, latest.version)
    ? refuse(`it is not higher than ${latest.version}, the latest`)
    : { _tag: 'Upload', name: id, version };
};

const leftUnfit = (
  built: ReadonlyArray<BuiltApp>,
  released: ReadonlyArray<ReleasedApp>,
  connect: ConnectRelease,
) =>
  released
    .filter(({ id }) => !built.some((app) => app.id === id))
    .flatMap(({ id, versions: [latest] }) => {
      const why = latest === undefined ? null : whyUnfit(id, latest, connect);
      return latest === undefined || why === null
        ? []
        : [refusedApp(id, latest.version, why)];
    });

export const publishingPlan = (
  built: {
    readonly connect: ConnectRelease;
    readonly apps: ReadonlyArray<BuiltApp>;
  },
  released: ReleaseList,
) => {
  const connect = planConnect(built.connect, released.connect);
  const activeConnect =
    connect._tag === 'Upload'
      ? built.connect
      : (released.connect[0] ?? built.connect);
  return {
    connect,
    apps: [
      ...built.apps.map((app) =>
        planApp(app, built.apps, released.apps, activeConnect),
      ),
      ...leftUnfit(built.apps, released.apps, activeConnect),
    ],
  };
};

export interface Publishing {
  readonly _tag: 'Upload' | 'Skip' | 'Changed' | 'Refuse';
  readonly name: string;
  readonly version: string;
  readonly why?: string;
}
