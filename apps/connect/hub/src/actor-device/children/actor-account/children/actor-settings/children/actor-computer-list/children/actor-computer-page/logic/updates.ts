import type {
  ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
import { QueryCache } from '@kestack/kabuki/query';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { removeKey, saveKey, saveModels, turnAgents } from './commands.ts';
import {
  computerTag,
  type ComputerPageShape,
  foundOffOf,
  keysOf,
  modelsOf,
  providersOf,
  sortedModels,
  withEffort,
  withModel,
  withoutModel,
} from './shared/index.ts';

type Self = InstanceOf<typeof ComputerPageShape>;

export const init: InitOf<typeof ComputerPageShape> = ({
  account,
  computer,
}) => ({
  model: { account, computer, busy: [], failed: null, found: true },
});

const busyWith = (self: Self, what: string) =>
  self.model.busy.includes(what) ? self.model.busy : [...self.model.busy, what];

const askedAgain = ({ model }: Self) =>
  QueryCache.reload({ tags: [computerTag(model)] });

const turned = (
  self: Self,
  turns: ReadonlyArray<{ readonly provider: Provider; readonly on: boolean }>,
  what: string,
) => {
  if (
    providersOf(self) === null ||
    turns.length === 0 ||
    self.model.busy.includes(what)
  )
    return {};
  const { account, computer } = self.model;
  return {
    model: { busy: busyWith(self, what), failed: null },
    command: turnAgents({ account, computer, what, turns }),
  };
};

const modelsSet = (
  self: Self,
  change: (models: ReadonlyArray<ModelChoice>) => ReadonlyArray<ModelChoice>,
) => {
  const models = modelsOf(self);
  if (models === null) return {};
  const { account, computer } = self.model;
  return {
    model: { busy: busyWith(self, 'models'), failed: null },
    command: saveModels({ account, computer, models: change(models) }),
  };
};

const keyChanged = (
  self: Self,
  name: string,
  write: (at: {
    account: string;
    computer: string;
  }) => ReturnType<typeof removeKey>,
) => {
  const what = `key/${name}`;
  if (keysOf(self) === null || self.model.busy.includes(what)) return {};
  const { account, computer } = self.model;
  return {
    model: { busy: busyWith(self, what), failed: null },
    command: write({ account, computer }),
  };
};

export const updates: UpdatesOf<typeof ComputerPageShape> = {
  Written: ({ what }, { model }) => ({
    model: { busy: model.busy.filter((each) => each !== what) },
  }),
  WriteFailed: ({ what, attempt, why }, self) => ({
    model: {
      busy: self.model.busy.filter((each) => each !== what),
      failed: { attempt, why },
    },
    command: askedAgain(self),
  }),
  Retried: (_, self) => ({
    model: { failed: null },
    command: askedAgain(self),
  }),
  AgentTurned: ({ provider, on }, self) =>
    turned(self, [{ provider, on }], `agent/${provider}`),
  FoundTurnedOn: (_, self) => {
    const providers = providersOf(self);
    return providers === null
      ? {}
      : turned(
          self,
          foundOffOf(providers).map((provider) => ({ provider, on: true })),
          'found',
        );
  },
  FoundDismissed: () => ({ model: { found: false } }),
  ModelAdded: ({ model: added }, self) =>
    modelsSet(self, (models) => withModel(models, added)),
  ModelsSorted: ({ models: order }, self) =>
    modelsSet(self, (models) => sortedModels(models, order)),
  ModelEffortSet: ({ model: changed, effort }, self) =>
    modelsSet(self, (models) => withEffort(models, changed, effort)),
  ModelRemoved: ({ model: removed }, self) =>
    modelsSet(self, (models) => withoutModel(models, removed)),
  KeySaved: ({ name, value }, self) =>
    keyChanged(self, name, (at) => saveKey({ ...at, name, value })),
  KeyRemoved: ({ name }, self) =>
    keyChanged(self, name, (at) => removeKey({ ...at, name })),
  FailureDismissed: () => ({ model: { failed: null } }),
};
