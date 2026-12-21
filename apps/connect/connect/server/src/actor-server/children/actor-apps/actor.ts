import { Actor } from '@kestack/kabuki';
import { App } from './children/actor-app/index.ts';
import {
  check,
  deleteData,
  operations,
  recover,
  removeVersion,
} from './effects.ts';
import { AppsShape, CHECK_EVERY } from './shape.ts';
import {
  installedKey,
  leftBehind,
  runnable,
  unkept,
  waitAfter,
} from './shared/index.ts';

export const Apps = AppsShape.build({
  init: (input) => ({
    model: {
      ...input,
      wanted: [],
      withData: [],
      onDisk: [],
      wantedHeard: false,
      deleting: [],
      statuses: {},
      checks: 0,
      checkIn: 0,
      checkTries: 0,
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ withData, onDisk }) => ({
          model: { withData, onDisk },
          state: { _tag: 'Watching' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Watching: {
      on: {
        WantedHeard: (heard, { model }) => {
          const wanted = heard.wanted.filter(
            (app, at) =>
              heard.wanted.findIndex(({ id }) => id === app.id) === at,
          );
          return {
            model: {
              wanted,
              wantedHeard: true,
              statuses: Object.fromEntries(
                Object.entries(model.statuses).filter(([id]) =>
                  wanted.some((app) => app.id === id),
                ),
              ),
              checks: model.checks + 1,
              checkIn: CHECK_EVERY,
              checkTries: 0,
            },
          };
        },
        WantedNotHeard: (_, { model }) => {
          const tries =
            waitAfter(model.pace, model.checkTries) === model.pace.longest
              ? model.checkTries
              : model.checkTries + 1;
          return {
            model: {
              checks: model.checks + 1,
              checkIn: waitAfter(model.pace, tries),
              checkTries: tries,
            },
          };
        },
        CheckAsked: (_, { model }) => ({
          model: { checks: model.checks + 1, checkIn: 0 },
        }),
        AppChanged: ({ id, status }, { model }) =>
          model.wanted.some((app) => app.id === id)
            ? {
                model: {
                  statuses: { ...model.statuses, [id]: status },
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
        check: { each: ({ model }) => [`${model.checks}`], run: check },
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
