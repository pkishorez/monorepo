import { Schema } from 'effect';
import {
  AppRelease,
  AppUpdate,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { appsRead, newsRead, newsSeen } from '../../../shared/index.ts';
import type { Known } from '../../../shared/index.ts';
import { allApps, yourApps } from './known.ts';

export const CONNECT = 'Connect';

export const Which = Schema.String.annotate({
  description: '“Connect”, or the id of an App',
  examples: [CONNECT, 'todos'],
});

export const Started = Schema.Struct({
  which: Which,
  restarts: AppUpdate.fields.restarts,
});

export const WaitingUpdate = Schema.Struct({
  which: Which,
  ...AppUpdate.fields,
});

interface Tabs extends Known {
  readonly model: {
    readonly notUpdated: {
      readonly which: string;
      readonly why: string;
    } | null;
  };
  readonly state:
    | { readonly _tag: 'Still' }
    | {
        readonly _tag: 'Updating';
        readonly started: ReadonlyArray<typeof Started.Type>;
      };
}

const names = new Intl.ListFormat('en');

const offered = (known: Known) => {
  const connect = newsSeen(known)?.update ?? null;
  return [
    ...(connect === null
      ? []
      : [{ which: CONNECT, restarts: connect.restarts }]),
    ...yourApps(known).flatMap(({ id, update }) =>
      update === undefined ? [] : [{ which: id, restarts: update.restarts }],
    ),
  ];
};

export const startedUpdate = (known: Known, which: string) =>
  offered(known).find((one) => one.which === which) ?? { which, restarts: [] };

export const waitingUpdates = (tabs: Tabs): ReadonlyArray<WaitingUpdate> => {
  const { state, model } = tabs;
  const started = state._tag === 'Updating' ? state.started : [];
  return [
    ...started.map((one) => ({ ...one, isUpdating: true, problem: null })),
    ...offered(tabs)
      .filter(({ which }) => !started.some((one) => one.which === which))
      .map((one) => ({
        ...one,
        isUpdating: false,
        problem:
          model.notUpdated?.which === one.which ? model.notUpdated.why : null,
      })),
  ];
};

export const updateOf = (
  updates: ReadonlyArray<WaitingUpdate>,
  which: string,
): AppUpdate | null => {
  const update = updates.find((one) => one.which === which);
  if (update === undefined) return null;
  const { restarts, isUpdating, problem } = update;
  return { restarts, isUpdating, problem };
};

export const releaseOf = (
  known: Known,
  updates: ReadonlyArray<WaitingUpdate>,
  which: string,
): AppRelease => {
  const isConnect = which === CONNECT;
  const read = isConnect ? newsRead(known) : appsRead(known);
  const releasedAt = isConnect
    ? newsSeen(known)?.releasedAt
    : allApps(known).find(({ id }) => id === which)?.releasedAt;
  return {
    update: updateOf(updates, which),
    ...(releasedAt === undefined ? {} : { releasedAt }),
    check: {
      isChecking: read._tag === 'Pending' || read.fetching,
      problem: read._tag === 'Failure' ? read.error.message : null,
    },
  };
};

export const restartsLine = ({ restarts }: AppUpdate) =>
  restarts.length === 0
    ? 'Nothing restarts.'
    : `${names.format(restarts)} will restart.`;

export { AppRelease };
export type { AppUpdate };
export type WaitingUpdate = typeof WaitingUpdate.Type;
