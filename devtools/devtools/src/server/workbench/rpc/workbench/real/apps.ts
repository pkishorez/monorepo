import type { Definition } from '@kestack/workbench';
import type { App } from '../contract/index.js';

type Way = Definition['apps'][string]['ways'][number];

const usedBy = ({ env, run }: Way) =>
  [
    ...Object.values(env),
    ...(run._tag === 'StaticSite' ? Object.values(run.routes) : []),
  ].flatMap((given) =>
    typeof given !== 'string' && given._tag === 'Reference' ? [given.app] : [],
  );

const dataIn = ({ data }: Way) =>
  data === undefined ? [] : [data._tag === 'Folder' ? data.folder : data.env];

export const appsIn = ({ apps }: Definition): ReadonlyArray<App> =>
  Object.entries(apps).map(([id, { name, group, ways, instances }]) => ({
    id,
    name,
    group,
    ways: ways.length === 1 ? [] : ways.map((way) => way.name),
    instances,
    serves: ways.some(({ run }) => run._tag === 'StaticSite' || run.serves),
    uses: [...new Set(ways.flatMap(usedBy))],
    data: ways.flatMap(dataIn)[0] ?? null,
  }));
