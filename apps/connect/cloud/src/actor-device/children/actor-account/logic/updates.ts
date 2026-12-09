import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { change, keepTab } from './commands.ts';
import {
  type AccountShape,
  type CollectionPlugin,
  type Computer,
  COMPUTERS_TAB,
  confirmedBy,
  isSettingsTab,
  targetOf,
  type Write,
} from './shared/index.ts';

type Model = InstanceOf<typeof AccountShape>['model'];

export const init: InitOf<typeof AccountShape> = ({ id }) => ({
  model: { id, tab: null, settings: COMPUTERS_TAB, visited: [] },
  state: { _tag: 'Loading' },
});

const listed = ({
  computers,
  collection,
}: {
  readonly computers: ReadonlyArray<Computer>;
  readonly collection: ReadonlyArray<CollectionPlugin>;
}) => ({
  state:
    computers.length === 0
      ? { _tag: 'Onboarding' as const }
      : {
          _tag: 'Connected' as const,
          computers,
          collection,
          writes: [],
          stale: null,
        },
});

const unreachable = ({ reason }: { readonly reason: string }) => ({
  state: { _tag: 'Unreachable' as const, reason },
});

const visiting = (model: Model, tab: string) =>
  model.visited.includes(tab) ? model.visited : [...model.visited, tab];

const shown = (model: Model, tab: string) => ({
  tab,
  settings: isSettingsTab(tab) ? tab : model.settings,
  visited: visiting(model, tab),
});

const settled = (
  writes: ReadonlyArray<Write>,
  computers: ReadonlyArray<Computer>,
  collection: ReadonlyArray<CollectionPlugin>,
) =>
  writes.flatMap((write) =>
    write.phase !== 'sent'
      ? [write]
      : confirmedBy(write.change, computers, collection) || write.seen >= 1
        ? []
        : [{ ...write, seen: write.seen + 1 }],
  );

export const updates: UpdatesOf<typeof AccountShape> = {
  TabRemembered: ({ tab }, { model }) =>
    tab === null || model.tab !== null ? {} : { model: shown(model, tab) },
  TabChosen: ({ tab }, { model }) => ({
    model: shown(model, tab),
    command: keepTab({ account: model.id, tab }),
  }),
  AccountChosen: ({ id }) => ({ emit: { _tag: 'AccountChosen', id } }),
  GoogleChosen: () => ({ emit: { _tag: 'GoogleChosen' } }),
  SignOutChosen: () => ({ emit: { _tag: 'SignOutChosen' } }),
  SignOutAllChosen: () => ({ emit: { _tag: 'SignOutAllChosen' } }),
};

export const loadingUpdates: UpdatesOf<typeof AccountShape, 'Loading'> = {
  ComputersListed: listed,
  ComputersUnreachable: unreachable,
};

export const onboardingUpdates: UpdatesOf<typeof AccountShape, 'Onboarding'> = {
  ComputersListed: listed,
  ComputersUnreachable: unreachable,
};

export const unreachableUpdates: UpdatesOf<typeof AccountShape, 'Unreachable'> =
  { ComputersListed: listed, ComputersUnreachable: unreachable };

export const connectedUpdates: UpdatesOf<typeof AccountShape, 'Connected'> = {
  ComputersListed: ({ computers, collection }, { state }) =>
    computers.length === 0
      ? { state: { _tag: 'Onboarding' } }
      : {
          state: {
            ...state,
            computers,
            collection,
            writes: settled(state.writes, computers, collection),
            stale: null,
          },
        },
  ComputersUnreachable: ({ reason }, { state }) => ({
    state: { ...state, stale: reason },
  }),
  ChangeChosen: ({ change: chosen }, { state, model }) => {
    const id = targetOf(chosen);
    if (
      state.writes.some((write) => write.id === id && write.phase === 'pending')
    )
      return {};
    return {
      state: {
        ...state,
        writes: [
          ...state.writes.filter((write) => write.id !== id),
          { id, change: chosen, phase: 'pending', reason: null, seen: 0 },
        ],
      },
      command: change({ account: model.id, id, change: chosen }),
    };
  },
  ChangeEnded: ({ id, reason }, { state }) => ({
    state: {
      ...state,
      writes: state.writes.flatMap((write) =>
        write.id !== id || write.phase !== 'pending'
          ? [write]
          : reason !== null
            ? [{ ...write, phase: 'failed' as const, reason }]
            : confirmedBy(write.change, state.computers, state.collection)
              ? []
              : [{ ...write, phase: 'sent' as const }],
      ),
    },
  }),
  FailureDismissed: ({ id }, { state }) => ({
    state: {
      ...state,
      writes: state.writes.filter(
        (write) => write.id !== id || write.phase !== 'failed',
      ),
    },
  }),
};
