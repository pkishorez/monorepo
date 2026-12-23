import type { ReleasedApp } from '../bucket/index.ts';
import { builtApp } from './built.ts';
import type { BuiltApp } from './built.ts';

const isSameCode = (
  { sha256 }: BuiltApp['release'],
  { sha256: other }: BuiltApp['release'],
) =>
  sha256['server.mjs'] === other['server.mjs'] &&
  sha256['ui.mjs'] === other['ui.mjs'];

const atVersion = (app: BuiltApp, version: string): BuiltApp => {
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

export const numbered = (
  app: BuiltApp,
  released: ReadonlyArray<ReleasedApp>,
): BuiltApp => {
  const { version } = app.release;
  const [latest] = released.find(({ id }) => id === app.id)?.versions ?? [];
  if (latest === undefined) return app;
  const isLatest = latest.version === version;
  if (!isLatest && !latest.version.startsWith(`${version}.`)) return app;
  if (isSameCode(latest, app.release)) return atVersion(app, latest.version);
  const build = isLatest ? 0 : Number(latest.version.slice(version.length + 1));
  return atVersion(app, `${version}.${build + 1}`);
};
