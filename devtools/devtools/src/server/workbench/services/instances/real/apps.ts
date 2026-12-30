import type { Definition } from '@kestack/workbench';
import type { App } from '../../../rpc/workbench/contract/index.js';
import { appsUsedBy, hostFor, instanceName, isWebApp } from './naming.js';
import type { Place, Way } from './naming.js';
import { urlFor } from './plan.js';

const dataNames = ({ data }: Way) =>
  data === undefined ? [] : [data._tag === 'Folder' ? data.folder : data.env];

export const missingSecrets = (
  { env }: Way,
  secrets: Readonly<Record<string, string>>,
) =>
  Object.values(env).flatMap((given) =>
    typeof given !== 'string' && given._tag === 'Secret' && !secrets[given.name]
      ? [given.name]
      : [],
  );

export const appsIn = (
  { apps }: Definition,
  place: Place,
  secrets: Readonly<Record<string, string>>,
): ReadonlyArray<App> =>
  Object.entries(apps).map(([id, app]) => {
    const {
      name,
      group,
      ways,
      instances,
      about = null,
      onlyForTests = false,
    } = app;
    return {
      id,
      name,
      group,
      ways: ways.map((way) => {
        const host =
          instances === 'many-per-worktree'
            ? null
            : hostFor(place, app, way, instanceName(id, app, way));
        return {
          name: way.name,
          address: host === null ? null : urlFor(host),
          isWebApp: isWebApp(way),
          hasBuild: way.build !== undefined,
          missingSecrets: missingSecrets(way, secrets),
        };
      }),
      instances,
      uses: [...new Set(ways.flatMap(appsUsedBy))],
      data: ways.flatMap(dataNames)[0] ?? null,
      about,
      onlyForTests,
    };
  });
