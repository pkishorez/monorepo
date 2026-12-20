import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';

import { freeId } from './shared/index.js';
import { FakeApp } from './children/actor-fake-app/index.js';
import {
  addFakeApp,
  addProject,
  forget,
  getFakeApp,
  locate,
  recall,
  remember,
  rememberProjects,
  startFakeApp,
} from './effects.js';
import { FakeAppsShape } from './shape.js';

export const FakeApps = FakeAppsShape.build({
  init: ({ origin }) => ({
    model: {
      origin,
      recalled: false,
      projects: [],
      kept: [],
      building: [],
      running: [],
    },
  }),
  operations: {
    getFakeApps: (self) =>
      Effect.map(self.get, ({ model }) => model.running.map(({ app }) => app)),
    getFakeApp,
    addFakeApp,
    startFakeApp,
    removeFakeApp: (self, { id }) =>
      Effect.asVoid(self.send({ _tag: 'Removed', id })),
    addProject,
    removeProject: (self, { id }) =>
      Effect.asVoid(self.send({ _tag: 'ProjectRemoved', id })),
    locate,
  },
  on: {
    Recalled: ({ projects, kept, served }, { model }) => ({
      model: {
        recalled: true,
        projects,
        kept,
        running: served.flatMap(({ id, files, builtAt }) => {
          const app = kept.find((one) => one.id === id);
          return app === undefined
            ? []
            : [
                {
                  build: crypto.randomUUID(),
                  app: {
                    id,
                    name: app.name,
                    folder: app.folder,
                    url: `${model.origin}/fakes/${id}/`,
                    builtAt,
                  },
                  files,
                },
              ];
        }),
      },
    }),
    Added: ({ folder, name, where }, { model }) => {
      const there = model.kept.some((one) => one.folder === folder);
      const kept = there
        ? model.kept.map((one) =>
            one.folder === folder ? { ...one, name, where } : one,
          )
        : [
            {
              id: freeId(
                name,
                model.kept.map(({ id }) => id),
              ),
              folder,
              name,
              where,
            },
            ...model.kept,
          ];
      return { model: { kept }, command: remember({ kept }) };
    },
    Located: ({ id, where }, { model }) => ({
      model: {
        kept: model.kept.map((one) =>
          one.id === id ? { ...one, where } : one,
        ),
      },
    }),
    BuildBegan: ({ build, id }, { model }) =>
      model.building.some((one) => one.id === id)
        ? {}
        : { model: { building: [...model.building, { build, id }] } },
    BuildEnded: ({ build }, { model }) => ({
      model: { building: model.building.filter((one) => one.build !== build) },
    }),
    Built: ({ build, files, builtAt }, { model }) => {
      const done = model.building.find((one) => one.build === build);
      const app = model.kept.find((one) => one.id === done?.id);
      if (done === undefined || app === undefined) return {};
      const { id, name, folder } = app;
      const url = `${model.origin}/fakes/${id}/`;
      const started = { build, app: { id, name, folder, url, builtAt }, files };
      const kept = [app, ...model.kept.filter((one) => one !== app)];
      return {
        command: remember({ kept }),
        model: {
          kept,
          building: model.building.filter((one) => one !== done),
          running: model.running.some((one) => one.app.id === id)
            ? model.running.map((one) => (one.app.id === id ? started : one))
            : [...model.running, started],
        },
      };
    },
    Removed: ({ id }, { model }) => {
      const kept = model.kept.filter((one) => one.id !== id);
      return {
        command: forget({ kept, id }),
        model: {
          kept,
          building: model.building.filter((one) => one.id !== id),
          running: model.running.filter(({ app }) => app.id !== id),
        },
      };
    },
    ProjectAdded: ({ folder, path, name, worktrees }, { model }) => {
      if (model.projects.some((one) => one.folder === folder)) return {};
      const id = freeId(
        name,
        model.projects.map((one) => one.id),
      );
      const projects = [
        { id, folder, path, name, found: true, worktrees },
        ...model.projects,
      ];
      return { model: { projects }, command: rememberProjects({ projects }) };
    },
    ProjectLocated: ({ id, found, worktrees }, { model }) => ({
      model: {
        projects: model.projects.map((one) =>
          one.id === id ? { ...one, found, worktrees } : one,
        ),
      },
    }),
    ProjectRemoved: ({ id }, { model }) => {
      const projects = model.projects.filter((one) => one.id !== id);
      return { model: { projects }, command: rememberProjects({ projects }) };
    },
    Remembered: () => ({}),
  },
  workers: { recall: { run: recall } },
  children: {
    apps: Actor.child(FakeApp, {
      each: ({ model }) => model.running,
      key: ({ build }) => build,
      input: ({ row }) => row,
    }),
  },
});
