import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';

import { FakeApp } from './children/actor-fake-app/index.js';
import {
  getFakeApp,
  recall,
  remember,
  startFakeApp,
  stopFakeApp,
} from './effects.js';
import { FakeAppsShape } from './shape.js';

const KEPT = 8;

export const FakeApps = FakeAppsShape.build({
  init: ({ origin }) => ({
    model: { origin, building: [], running: [], recent: [] },
  }),
  operations: {
    getFakeApps: (self) =>
      Effect.map(self.get, ({ model }) => model.running.map(({ app }) => app)),
    getFakeApp,
    startFakeApp,
    stopFakeApp,
    forgetRecent: (self, { folder }) =>
      Effect.asVoid(self.send({ _tag: 'Forgotten', folder })),
  },
  on: {
    BuildBegan: ({ build, folder, name, again }, { model }) => {
      const running = model.running.find(({ app }) => app.folder === folder);
      if (
        model.building.some((one) => one.folder === folder) ||
        (running !== undefined && !again)
      )
        return {};
      const taken = new Set([
        ...model.building.map(({ id }) => id),
        ...model.running.map(({ app }) => app.id),
      ]);
      const slug =
        name
          .toLowerCase()
          .replaceAll(/[^a-z0-9]+/g, '-')
          .replaceAll(/^-|-$/g, '') || 'app';
      let id = running?.app.id ?? slug;
      for (let next = 2; running === undefined && taken.has(id); next++)
        id = `${slug}-${next}`;
      return {
        model: { building: [...model.building, { build, folder, id }] },
      };
    },
    BuildEnded: ({ build }, { model }) => ({
      model: { building: model.building.filter((one) => one.build !== build) },
    }),
    Built: ({ build, name, files, builtAt }, { model }) => {
      const done = model.building.find((one) => one.build === build);
      if (done === undefined) return {};
      const { id, folder } = done;
      const url = `${model.origin}/fakes/${id}/`;
      const started = { build, app: { id, name, folder, url, builtAt }, files };
      const recent = [
        { folder, name },
        ...model.recent.filter((one) => one.folder !== folder),
      ].slice(0, KEPT);
      return {
        command: remember({ recent }),
        model: {
          recent,
          building: model.building.filter((one) => one !== done),
          running: model.running.some(({ app }) => app.id === id)
            ? model.running.map((one) => (one.app.id === id ? started : one))
            : [...model.running, started],
        },
      };
    },
    Stopped: ({ id }, { model }) => ({
      model: {
        building: model.building.filter((one) => one.id !== id),
        running: model.running.filter(({ app }) => app.id !== id),
      },
    }),
    Recalled: ({ recent }, { model }) => ({
      model: {
        recent: [
          ...model.recent,
          ...recent.filter(
            ({ folder }) => !model.recent.some((one) => one.folder === folder),
          ),
        ].slice(0, KEPT),
      },
    }),
    Forgotten: ({ folder }, { model }) => {
      const recent = model.recent.filter((one) => one.folder !== folder);
      return { model: { recent }, command: remember({ recent }) };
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
