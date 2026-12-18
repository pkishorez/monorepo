import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';

import { remember } from './commands.js';
import type { FakeAppsShape } from './shared/index.js';

type Model = InstanceOf<typeof FakeAppsShape>['model'];
type Recent = Model['recent'];

const KEPT = 8;

const without = (recent: Recent, folder: string) =>
  recent.filter((one) => one.folder !== folder);

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '') || 'app';

const freeId = ({ building, running }: Model, name: string) => {
  const taken = new Set([
    ...building.map(({ id }) => id),
    ...running.map(({ app }) => app.id),
  ]);
  const slug = slugOf(name);
  let id = slug;
  for (let next = 2; taken.has(id); next++) id = `${slug}-${next}`;
  return id;
};

export const init: InitOf<typeof FakeAppsShape> = ({ origin }) => ({
  model: { origin, building: [], running: [], recent: [] },
});

export const updates: UpdatesOf<typeof FakeAppsShape> = {
  BuildBegan: ({ build, folder, name, again }, { model }) => {
    const running = model.running.find(({ app }) => app.folder === folder);
    if (
      model.building.some((one) => one.folder === folder) ||
      (running !== undefined && !again)
    )
      return {};
    const id = running?.app.id ?? freeId(model, name);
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
    const recent = [{ folder, name }, ...without(model.recent, folder)].slice(
      0,
      KEPT,
    );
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
    const recent = without(model.recent, folder);
    return { model: { recent }, command: remember({ recent }) };
  },
  Remembered: () => ({}),
};
