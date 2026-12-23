import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { App } from './children/actor-app/index.ts';
import {
  adopt,
  deleteData,
  operations,
  recover,
  removeVersion,
} from './effects.ts';
import { AppsShape } from './shape.ts';
import type { Wanted } from './shape.ts';
import { installedKey, leftBehind, runnable, unkept } from './shared/index.ts';

type Model = InstanceOf<typeof AppsShape>['model'];

const wantedHeard = (heard: ReadonlyArray<Wanted>, model: Model) => {
  const wanted = heard.filter(
    (app, at) => heard.findIndex(({ id }) => id === app.id) === at,
  );
  return {
    wanted,
    statuses: Object.fromEntries(
      Object.entries(model.statuses).filter(([id]) =>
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
        Recovered: ({ withData, onDisk, wanted }) =>
          wanted === null
            ? { model: { withData, onDisk }, state: { _tag: 'Waiting' } }
            : {
                model: { withData, onDisk, wanted },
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
          model.wanted.some((app) => app.id === id)
            ? {
                model: {
                  statuses: { ...model.statuses, [id]: status },
                  starts:
                    status._tag === 'Crashed'
                      ? model.starts
                      : { ...model.starts, [id]: status.start },
                  onDisk: model.onDisk.some(
                    (one) => one.id === id && one.version === status.version,
                  )
                    ? model.onDisk
                    : [...model.onDisk, { id, version: status.version }],
                  withData:
                    status._tag === 'Running' && !model.withData.includes(id)
                      ? [...model.withData, id]
                      : model.withData,
                },
              }
            : {},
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
        VersionRemoved: ({ id, version }, { model }) => ({
          model: {
            onDisk: model.onDisk.filter(
              (one) => one.id !== id || one.version !== version,
            ),
          },
        }),
      },
      workers: {
        deleteData: { each: ({ model }) => model.deleting, run: deleteData },
        removeVersion: {
          each: ({ model }) => unkept(model).map(installedKey),
          run: removeVersion,
        },
      },
      children: {
        apps: Actor.child(App, {
          each: ({ model }) => runnable(model),
          key: (app) => app.id,
          input: ({ model, row }) => ({
            id: row.id,
            connect: model.connect,
            pace: model.pace,
            startsBefore: model.starts[row.id] ?? 0,
          }),
          props: ({ row }) => ({
            version: row.version,
            manifest: row.manifest,
            server: row.server,
          }),
          emits: {
            Changed: ({ status }, id) => ({ _tag: 'AppChanged', id, status }),
          },
        }),
      },
    },
  },
});
