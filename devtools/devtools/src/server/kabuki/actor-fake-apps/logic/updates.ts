import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';

import type { FakeAppsShape } from './shared/index.js';

type Model = InstanceOf<typeof FakeAppsShape>['model'];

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
  model: { origin, building: [], running: [] },
});

export const updates: UpdatesOf<typeof FakeAppsShape> = {
  BuildBegan: ({ build, folder, name }, { model }) =>
    model.building.some((one) => one.folder === folder) ||
    model.running.some(({ app }) => app.folder === folder)
      ? {}
      : {
          model: {
            building: [
              ...model.building,
              { build, folder, id: freeId(model, name) },
            ],
          },
        },
  BuildEnded: ({ build }, { model }) => ({
    model: { building: model.building.filter((one) => one.build !== build) },
  }),
  Built: ({ build, name, files, builtAt }, { model }) => {
    const done = model.building.find((one) => one.build === build);
    if (done === undefined) return {};
    const { id, folder } = done;
    const url = `${model.origin}/fakes/${id}/`;
    return {
      model: {
        building: model.building.filter((one) => one !== done),
        running: [
          ...model.running,
          { app: { id, name, folder, url, builtAt }, files },
        ],
      },
    };
  },
  Stopped: ({ id }, { model }) => ({
    model: { running: model.running.filter(({ app }) => app.id !== id) },
  }),
};
