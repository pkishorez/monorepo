import type { ConnectRelease, ReleasedApp } from '../bucket/index.ts';
import { builtApp } from './built.ts';
import type { BuiltApp, BuiltConnect } from './built.ts';

const isSameAppCode = (
  { sha256 }: BuiltApp['release'],
  { sha256: other }: BuiltApp['release'],
) =>
  sha256['server.mjs'] === other['server.mjs'] &&
  sha256['ui.mjs'] === other['ui.mjs'];

const atAppVersion = (app: BuiltApp, version: string): BuiltApp => {
  const { files, release } = app;
  return version === release.version
    ? app
    : builtApp(
        { ...app, version, needs: release.needs },
        {
          server: files['server.mjs'],
          ui: files['ui.mjs'],
          manifest: JSON.stringify({
            ...JSON.parse(files['app.json']),
            version,
          }),
        },
      );
};

const nextBuildVersion = (version: string, latestVersion: string): string => {
  const build =
    latestVersion === version
      ? 0
      : Number(latestVersion.slice(version.length + 1));
  return `${version}.${build + 1}`;
};

export const numberedConnect = (
  connect: BuiltConnect,
  released: ReadonlyArray<ConnectRelease>,
): BuiltConnect => {
  const { version, sha256 } = connect.release;
  const [latest] = released;
  if (latest === undefined) return connect;
  const isLatest = latest.version === version;
  if (!isLatest && !latest.version.startsWith(`${version}.`)) return connect;
  const nextVersion =
    latest.sha256 === sha256
      ? latest.version
      : nextBuildVersion(version, latest.version);
  return nextVersion === version
    ? connect
    : { ...connect, release: { ...connect.release, version: nextVersion } };
};

export const numberedApp = (
  app: BuiltApp,
  released: ReadonlyArray<ReleasedApp>,
): BuiltApp => {
  const { version } = app.release;
  const [latest] = released.find(({ id }) => id === app.id)?.versions ?? [];
  if (latest === undefined) return app;
  const isLatest = latest.version === version;
  if (!isLatest && !latest.version.startsWith(`${version}.`)) return app;
  if (isSameAppCode(latest, app.release))
    return atAppVersion(app, latest.version);
  return atAppVersion(app, nextBuildVersion(version, latest.version));
};
