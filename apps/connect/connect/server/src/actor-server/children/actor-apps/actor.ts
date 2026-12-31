import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { App } from './children/actor-app/index.ts';
import { LocalApp } from './children/actor-local-app/index.ts';
import {
  adopt,
  deleteData,
  operations,
  recover,
  removeServer,
} from './effects.ts';
import { AppsShape } from './shape.ts';
import type { Wanted } from './shape.ts';
import {
  installedKey,
  isToRun,
  leftBehind,
  localApps,
  runnable,
  unkept,
} from './shared/index.ts';

type Model = InstanceOf<typeof AppsShape>['model'];

const wantedHeard = (heard: ReadonlyArray<Wanted>, model: Model) => {
  const wanted = heard.filter(
    (app, at) => heard.findIndex(({ id }) => id === app.id) === at,
  );
  return {
    wanted,
    statuses: Object.fromEntries(
      Object.entries(model.statuses).filter(([id]) => isToRun(wanted, id)),
    ),
    notDownloaded: Object.fromEntries(
      Object.entries(model.notDownloaded).filter(([id]) => isToRun(wanted, id)),
    ),
    built: Object.fromEntries(
      Object.entries(model.built).filter(([id]) =>
        wanted.some((app) => app.id === id),
      ),
    ),
  };
};

export const Apps = AppsShape.build({
  init: (input) => ({
    model: {
      ...input,
      wanted: [],
      withData: [],
      onDisk: [],
      deleting: [],
      statuses: {},
      notDownloaded: {},
      built: {},
      starts: {},
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  workers: {
    adopt: {
      each: ({ props, state }) =>
        state._tag === 'Recovering' || props.wanted === null
          ? []
          : [JSON.stringify(props.wanted)],
      run: adopt,
    },
  },
  states: {
    Recovering: {
      on: {
        Recovered: ({ withData, onDisk, wanted }, { model }) =>
          wanted === null
            ? { model: { withData, onDisk }, state: { _tag: 'Waiting' } }
            : {
                model: { withData, onDisk, ...wantedHeard(wanted, model) },
                state: { _tag: 'Watching' },
              },
      },
      workers: { recover: { run: recover } },
    },
    Waiting: {
      on: {
        WantedHeard: ({ wanted }, { model }) => ({
          model: wantedHeard(wanted, model),
          state: { _tag: 'Watching' },
        }),
      },
    },
    Watching: {
      on: {
        WantedHeard: ({ wanted }, { model }) => ({
          model: wantedHeard(wanted, model),
        }),
        AppChanged: ({ id, status }, { model }) =>
          isToRun(model.wanted, id)
            ? {
                model: {
                  statuses: { ...model.statuses, [id]: status },
                  starts:
                    status._tag === 'Crashed'
                      ? model.starts
                      : { ...model.starts, [id]: status.start },
                  onDisk: model.onDisk.some(
                    (one) => one.id === id && one.sha256 === status.sha256,
                  )
                    ? model.onDisk
                    : [...model.onDisk, { id, sha256: status.sha256 }],
                  withData:
                    status._tag === 'Running' && !model.withData.includes(id)
                      ? [...model.withData, id]
                      : model.withData,
                },
              }
            : {},
        AppNotDownloaded: ({ id, sha256, why }, { model }) =>
          isToRun(model.wanted, id)
            ? {
                model: {
                  notDownloaded: {
                    ...model.notDownloaded,
                    [id]: { sha256, why },
                  },
                },
              }
            : {},
        LocalAppChanged: ({ id, status }, { model }) => {
          const sha256 = status.current?.serverSha256;
          return {
            model: {
              built: { ...model.built, [id]: status },
              onDisk:
                sha256 === undefined ||
                model.onDisk.some(
                  (one) => one.id === id && one.sha256 === sha256,
                )
                  ? model.onDisk
                  : [...model.onDisk, { id, sha256 }],
            },
          };
        },
        DeleteAsked: ({ id }, { model }) =>
          leftBehind(model).includes(id) && !model.deleting.includes(id)
            ? { model: { deleting: [...model.deleting, id] } }
            : {},
        DataDeleted: ({ id }, { model }) => ({
          model: {
            deleting: model.deleting.filter((one) => one !== id),
            withData: model.withData.filter((one) => one !== id),
          },
        }),
        DeleteFailed: ({ id }, { model }) => ({
          model: { deleting: model.deleting.filter((one) => one !== id) },
        }),
        ServerRemoved: ({ id, sha256 }, { model }) => ({
          model: {
            onDisk: model.onDisk.filter(
              (one) => one.id !== id || one.sha256 !== sha256,
            ),
          },
        }),
      },
      workers: {
        deleteData: { each: ({ model }) => model.deleting, run: deleteData },
        removeServer: {
          each: ({ model }) => unkept(model).map(installedKey),
          run: removeServer,
        },
      },
      children: {
        localApps: Actor.child(LocalApp, {
          each: ({ model }) => localApps(model),
          key: (app) => app.id,
          input: ({ row }) => ({ id: row.id }),
          props: ({ model, row }) => {
            const status = model.statuses[row.id];
            return {
              folder: row.folder,
              onDisk: model.onDisk
                .filter(({ id }) => id === row.id)
                .map(({ sha256 }) => sha256),
              running: status?._tag === 'Running' ? status.sha256 : null,
            };
          },
          emits: {
            Changed: ({ status }, id) => ({
              _tag: 'LocalAppChanged',
              id,
              status,
            }),
          },
        }),
        apps: Actor.child(App, {
          each: ({ model }) => runnable(model),
          key: (app) => app.id,
          input: ({ model, row }) => ({
            id: row.id,
            connect: model.connect,
            pace: model.pace,
            startsBefore: model.starts[row.id] ?? 0,
          }),
          props: ({ row }) => ({ server: row.server }),
          emits: {
            Changed: ({ status }, id) => ({ _tag: 'AppChanged', id, status }),
            NotDownloaded: ({ sha256, why }, id) => ({
              _tag: 'AppNotDownloaded',
              id,
              sha256,
              why,
            }),
          },
        }),
      },
    },
  },
});
