import type { ModelChoice, Provider } from '@kestack/connect-protocol/agent';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { removeKey, saveKey, saveModels, turnAgents } from './commands.ts';
import {
  type ComputerPageShape,
  foundOffOf,
  type Setup,
  sortedModels,
  withEffort,
  withModel,
  withoutModel,
  withTurned,
} from './shared/index.ts';

type Self = InstanceOf<typeof ComputerPageShape>;

export const init: InitOf<typeof ComputerPageShape> = ({
  account,
  computer,
}) => ({
  model: {
    account,
    computer,
    reading: { _tag: 'Loading' },
    busy: [],
    failed: null,
    found: true,
  },
});

const readyOf = ({ model }: Self): Setup | null =>
  model.reading._tag === 'Ready' ? model.reading : null;

const busyWith = (self: Self, what: string) =>
  self.model.busy.includes(what) ? self.model.busy : [...self.model.busy, what];

const turned = (
  self: Self,
  turns: ReadonlyArray<{ readonly provider: Provider; readonly on: boolean }>,
  what: string,
) => {
  const ready = readyOf(self);
  if (ready === null || turns.length === 0 || self.model.busy.includes(what))
    return {};
  const { account, computer } = self.model;
  return {
    model: {
      reading: { _tag: 'Ready' as const, ...withTurned(ready, turns) },
      busy: busyWith(self, what),
      failed: null,
    },
    command: turnAgents({ account, computer, what, turns }),
  };
};

const modelsSet = (
  self: Self,
  change: (ready: Setup) => ReadonlyArray<ModelChoice>,
) => {
  const ready = readyOf(self);
  if (ready === null) return {};
  const models = change(ready);
  const { account, computer } = self.model;
  return {
    model: {
      reading: { _tag: 'Ready' as const, ...ready, models },
      busy: busyWith(self, 'models'),
      failed: null,
    },
    command: saveModels({ account, computer, models }),
  };
};

export const updates: UpdatesOf<typeof ComputerPageShape> = {
  Loaded: ({ _tag, ...setup }) => ({
    model: { reading: { _tag: 'Ready', ...setup } },
  }),
  LoadFailed: ({ why, tooOld }) => ({
    model: {
      reading: tooOld ? { _tag: 'TooOld' } : { _tag: 'Unreachable', why },
    },
  }),
  Written: ({ what, setup }, { model }) => {
    const busy = model.busy.filter((each) => each !== what);
    return busy.length === 0
      ? { model: { busy, reading: { _tag: 'Ready', ...setup } } }
      : { model: { busy } };
  },
  WriteFailed: ({ what, attempt, why, tooOld }, { model }) => ({
    model: {
      busy: model.busy.filter((each) => each !== what),
      failed: { attempt, why },
      reading: tooOld ? { _tag: 'TooOld' } : { _tag: 'Loading' },
    },
  }),
  Retried: () => ({ model: { reading: { _tag: 'Loading' }, failed: null } }),
  AgentTurned: ({ provider, on }, self) =>
    turned(self, [{ provider, on }], `agent/${provider}`),
  FoundTurnedOn: (_, self) => {
    const ready = readyOf(self);
    return ready === null
      ? {}
      : {
          ...turned(
            self,
            foundOffOf(ready).map((provider) => ({ provider, on: true })),
            'found',
          ),
        };
  },
  FoundDismissed: () => ({ model: { found: false } }),
  ModelAdded: ({ model: added }, self) =>
    modelsSet(self, (ready) => withModel(ready.models, added)),
  ModelsSorted: ({ models }, self) =>
    modelsSet(self, (ready) => sortedModels(ready, models)),
  ModelEffortSet: ({ model: changed, effort }, self) =>
    modelsSet(self, (ready) => withEffort(ready.models, changed, effort)),
  ModelRemoved: ({ model: removed }, self) =>
    modelsSet(self, (ready) => withoutModel(ready.models, removed)),
  KeySaved: ({ name, value }, self) => {
    const what = `key/${name}`;
    if (readyOf(self) === null || self.model.busy.includes(what)) return {};
    const { account, computer } = self.model;
    return {
      model: { busy: busyWith(self, what), failed: null },
      command: saveKey({ account, computer, name, value }),
    };
  },
  KeyRemoved: ({ name }, self) => {
    const ready = readyOf(self);
    const what = `key/${name}`;
    if (ready === null || self.model.busy.includes(what)) return {};
    const { account, computer } = self.model;
    return {
      model: {
        reading: {
          _tag: 'Ready',
          ...ready,
          keys: ready.keys.filter((key) => key.name !== name),
        },
        busy: busyWith(self, what),
        failed: null,
      },
      command: removeKey({ account, computer, name }),
    };
  },
  FailureDismissed: () => ({ model: { failed: null } }),
};
