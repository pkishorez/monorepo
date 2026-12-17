import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Accepted } from '../../../../../../replica/index.ts';
import {
  targetOf,
  writesChosen,
  writesDismissed,
  writesEnded,
} from '../../../logic/shared/index.ts';
import type { InstanceOf } from '@kestack/kabuki/types';
import { acceptedAs, asksForAnything } from '../../../logic/shared/index.ts';
import { change } from './commands.ts';
import type { ComputersShape } from './shared/index.ts';

type Model = InstanceOf<typeof ComputersShape>['model'];

const install = (model: Model, computer: string, plugin: string) => {
  const chosen = {
    _tag: 'Install' as const,
    computer,
    plugin,
    runner: 'process' as const,
  };
  const writes = writesChosen(model.writes, chosen);
  return writes === null
    ? null
    : {
        writes,
        command: change({
          account: model.account,
          id: targetOf(chosen),
          change: chosen,
        }),
      };
};

const endsAdding = (
  { writes, adding }: Model,
  id: string,
  reason: string | null,
) => {
  const ended = writes.find((write) => write.id === id)?.change;
  return (
    reason === null && ended?._tag === 'Install' && ended.computer === adding
  );
};

export const init: InitOf<typeof ComputersShape> = ({ account }) => ({
  state: { _tag: 'Settled', missed: null },
  model: {
    account,
    picked: null,
    picking: false,
    writes: [],
    connecting: false,
    opened: null,
    adding: null,
    asking: null,
  },
});

export const updates: UpdatesOf<typeof ComputersShape> = {
  ComputerPicked: ({ computer }, { props }) =>
    computer === null || props.computers.some(({ id }) => id === computer)
      ? { model: { picked: computer, picking: false } }
      : {},
  PickerOpened: ({ open }) => ({ model: { picking: open } }),
  ConnectOpened: ({ open }) => ({
    model: { connecting: open, picking: false },
  }),
  AppOpened: ({ computer, plugin }) => ({
    model: { opened: { computer, plugin } },
  }),
  AppLeft: () => ({ model: { opened: null } }),
  AddOpened: ({ computer }) => ({ model: { adding: computer } }),
  AddClosed: () => ({ model: { adding: null, asking: null } }),
  ChangeChosen: ({ change: chosen }, { model }) => {
    const writes = writesChosen(model.writes, chosen);
    return writes === null
      ? {}
      : {
          model: { writes },
          command: change({
            account: model.account,
            id: targetOf(chosen),
            change: chosen,
          }),
        };
  },
  AddChosen: ({ computer, plugin }, { model, data }) => {
    const release = data.releases?.value?.find(({ name }) => name === plugin);
    if (release !== undefined && asksForAnything(release.permissions))
      return { model: { asking: { computer, plugin } } };
    const installed = install(model, computer, plugin);
    return installed === null
      ? {}
      : { model: { writes: installed.writes }, command: installed.command };
  },
  AddConfirmed: (_, { model, data }) => {
    if (model.asking === null) return {};
    const { computer, plugin } = model.asking;
    const release = data.releases?.value?.find(({ name }) => name === plugin);
    const installed = install(model, computer, plugin);
    return {
      model: {
        asking: null,
        ...(installed === null ? {} : { writes: installed.writes }),
      },
      command: [
        ...(installed === null ? [] : [installed.command]),
        ...(release === undefined
          ? []
          : [
              Accepted.upsert({ account: model.account }, [
                acceptedAs(plugin, release.permissions),
              ]),
            ]),
      ],
    };
  },
  AddLeft: () => ({ model: { asking: null } }),
  ChangeEnded: ({ id, reason }, { model }) => ({
    model: {
      adding: endsAdding(model, id, reason) ? null : model.adding,
      writes: writesEnded(model.writes, id, reason),
      picked:
        reason === null && id === `${model.picked}#remove`
          ? null
          : model.picked,
    },
  }),
  FailureDismissed: ({ id }, { model }) => ({
    model: { writes: writesDismissed(model.writes, id) },
  }),
};

export const settledUpdates: UpdatesOf<typeof ComputersShape, 'Settled'> = {
  RefreshAsked: () => ({
    state: { _tag: 'Refreshing' },
    model: { picking: false },
  }),
};

export const refreshingUpdates: UpdatesOf<typeof ComputersShape, 'Refreshing'> =
  {
    RefreshEnded: ({ missed }) => ({ state: { _tag: 'Settled', missed } }),
  };
