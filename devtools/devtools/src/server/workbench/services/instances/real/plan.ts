import { join } from 'node:path';
import { DEVTOOLS_PATH, programEnv } from '@kestack/devtools-kabuki/devtools';
import type { Definition } from '@kestack/workbench';
import { isUp } from '../../../rpc/workbench/contract/index.js';
import type { Instance } from '../../../rpc/workbench/contract/index.js';
import type { Plan } from './actor-workbench/index.js';
import { dataIn, logIn } from './kept.js';
import {
  appsUsedBy,
  hostFor,
  instanceName,
  isWebApp,
  placeName,
  portFor,
} from './naming.js';
import type { App, Place, Way } from './naming.js';

export const urlFor = (host: string) => `https://${host}`;

export interface PlanAsked {
  readonly definition: Definition;
  readonly place: Place;
  readonly id: string;
  readonly app: App;
  readonly way: Way;
  readonly name: string;
  readonly folder: string;
  readonly rebuild: boolean;
  readonly play: Plan['play'];
  readonly certificate: string | null;
  readonly devtools: string;
  readonly token: string | null;
  readonly current: (app: string) => Instance | null;
}

export const wayNamed = ({ ways }: App, name: string | null): Way =>
  ways.find((way) => way.name === name) ?? ways[0];

export const planFor = ({
  definition,
  place,
  id,
  app,
  way,
  name,
  folder,
  rebuild,
  play,
  certificate,
  devtools,
  token,
  current,
}: PlanAsked): Plan => {
  const served = (id: string) => {
    const other = definition.apps[id];
    if (other === undefined) return null;
    const chosen = wayNamed(other, current(id)?.way ?? null);
    const instance = instanceName(id, other, chosen);
    const host = hostFor(place, other, chosen, instance);
    return host === null
      ? null
      : { url: urlFor(host), port: portFor(place, instance) };
  };
  const { run } = way;
  const used = appsUsedBy(way);
  const valued = (one: Way['env'][string]) =>
    typeof one === 'string'
      ? one
      : one._tag === 'Reference'
        ? `${served(one.app)?.[one.of] ?? ''}`
        : '';
  const host = hostFor(place, app, way, name);
  const port = portFor(place, name);
  const at = join(place.path, way.folder);
  const instance = placeName(place, app, name);
  return {
    project: place.project,
    app: id,
    worktree: place.path,
    folder: at,
    log: logIn(folder),
    build: way.build ?? null,
    rebuild,
    play,
    run:
      run._tag === 'Command'
        ? {
            _tag: 'Command',
            command: run.command,
            env: {
              ...(host === null
                ? {}
                : {
                    PORT: `${port}`,
                    HOST: '127.0.0.1',
                    PORTLESS_URL: urlFor(host),
                  }),
              ...(way.data?._tag === 'Env'
                ? { [way.data.env]: dataIn(folder) }
                : {}),
              ...programEnv({ url: devtools, instance, token }),
            },
          }
        : {
            _tag: 'StaticSite',
            files: join(at, run.files),
            routes: {
              ...Object.fromEntries(
                Object.entries(run.routes).map(([path, to]) => [
                  path,
                  valued(to),
                ]),
              ),
              [DEVTOOLS_PATH]: `${devtools}${DEVTOOLS_PATH}`,
            },
          },
    env: {
      ...(certificate === null ? {} : { NODE_EXTRA_CA_CERTS: certificate }),
      ...Object.fromEntries(
        Object.entries(way.env)
          .filter(([, one]) => typeof one === 'string' || one._tag !== 'Secret')
          .map(([key, one]) => [key, valued(one)]),
      ),
    },
    secrets: Object.fromEntries(
      Object.entries(way.env).flatMap(([key, one]) =>
        typeof one !== 'string' && one._tag === 'Secret'
          ? [[key, one.name]]
          : [],
      ),
    ),
    address: host === null ? null : { host, port },
    placeName: instance,
    webApp: isWebApp(way) ? { folder } : null,
    uses: used.flatMap((id) => {
      const other = served(id);
      return other === null ? [] : [{ app: id, url: other.url }];
    }),
    waitsFor: used.flatMap((id) => {
      const instance = current(id);
      const other = served(id);
      return other === null || instance === null || !isUp(instance)
        ? []
        : [{ app: id, port: other.port }];
    }),
  };
};
