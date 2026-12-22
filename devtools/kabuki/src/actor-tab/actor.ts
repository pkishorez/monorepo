import { Effect, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { DEFAULT_ENVIRONMENT } from '../server/rpc/contract/index.ts';
import type { Refusal } from '../server/rpc/contract/index.ts';
import type { DialAsked } from '../server/rpc/session/contract/index.ts';
import type { LinkCalls } from '../services/kabuki-session/contract/index.ts';
import {
  DEFAULT_DEVTOOLS,
  backOff,
  choose,
  dialDevtools,
  keepName,
  readableName,
  saveDialed,
} from './effects/index.ts';
import { TabShape } from './shape.ts';
import type { Served } from './shape.ts';
import { linkNow } from './shared/index.ts';

const FIRST = 500;
const LONGEST = 10_000;

interface Model {
  readonly served: Served | null;
  readonly attempt: number;
}

const dialAgain = (
  model: Model,
  changes: {
    readonly name?: string;
    readonly url?: string;
    readonly token?: string | null;
  } = {},
  takeOver = false,
  wait = FIRST,
) => ({
  model: { ...changes, attempt: model.attempt + 1 },
  state: { _tag: 'Looking', takeOver, wait } as const,
});

const renamed = (name: string, model: Model) => ({
  ...dialAgain(model, { name }),
  command: keepName({ app: model.served?.app.name ?? '', name }),
});

const moved = ({ url, token }: DialAsked, model: Model) => ({
  ...dialAgain(model, { url: url ?? DEFAULT_DEVTOOLS, token: token ?? null }),
  command: saveDialed({
    app: model.served?.app.name ?? '',
    ...(url === undefined ? {} : { url }),
    ...(token === undefined ? {} : { token }),
  }),
});

const refusedAs = (why: Refusal) =>
  why === 'Taken' || why === 'TakenOver'
    ? ({ state: { _tag: why } } as const)
    : ({ state: { _tag: 'Refused', why } } as const);

const detached = () => ({
  model: { served: null },
  state: { _tag: 'Off' } as const,
});

export const Tab = TabShape.build({
  init: () => ({
    model: {
      served: null,
      name: '',
      url: DEFAULT_DEVTOOLS,
      token: null,
      environment: DEFAULT_ENVIRONMENT,
      attempt: 0,
    },
    state: { _tag: 'Off' },
  }),
  workers: {
    line: {
      each: ({ model, state }) =>
        state._tag === 'Looking' || state._tag === 'Connected'
          ? [String(model.attempt)]
          : [],
      run: dialDevtools,
    },
  },
  states: {
    Off: {
      on: {
        Attached: ({ served, asked, page, isBuild }) => ({
          model: { served },
          state: { _tag: 'Choosing', asked, page, isBuild },
        }),
      },
    },
    Choosing: {
      on: {
        Chosen: ({ environment, ...chosen }, { model }) => {
          const next = dialAgain(model, chosen);
          return { ...next, model: { ...next.model, environment } };
        },
        Unswitched: () => ({ state: { _tag: 'SwitchedOff' } }),
        Detached: detached,
      },
      workers: { choose: { run: choose } },
    },
    SwitchedOff: {
      on: { Detached: detached },
    },
    Looking: {
      on: {
        Held: ({ devtools }) => ({ state: { _tag: 'Connected', devtools } }),
        Closed: ({ opened }, { model, state }) =>
          opened
            ? dialAgain(model)
            : {
                state: {
                  _tag: 'Unreachable',
                  takeOver: state.takeOver,
                  wait: state.wait,
                },
              },
        Refused: ({ why }) => refusedAs(why),
        Renamed: ({ name }, { model }) => renamed(name, model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
    },
    Connected: {
      on: {
        Closed: (_, { model }) => dialAgain(model),
        Refused: ({ why }) => refusedAs(why),
        Renamed: ({ name }, { model }) => renamed(name, model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
    },
    Unreachable: {
      on: {
        Waited: (_, { model, state }) =>
          dialAgain(
            model,
            {},
            state.takeOver,
            Math.min(state.wait * 2, LONGEST),
          ),
        Retried: (_, { model }) => dialAgain(model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
      workers: { wait: { run: backOff } },
    },
    Refused: {
      on: {
        Retried: (_, { model }) => dialAgain(model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
    },
    Taken: {
      on: {
        TookOver: (_, { model }) => dialAgain(model, {}, true),
        Retried: (_, { model }) => dialAgain(model),
        Renamed: ({ name }, { model }) => renamed(name, model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
    },
    TakenOver: {
      on: {
        TookOver: (_, { model }) => dialAgain(model, {}, true),
        Renamed: ({ name }, { model }) => renamed(name, model),
        Moved: (asked, { model }) => moved(asked, model),
        Detached: detached,
      },
    },
  },
});

export type KabukiLink = Runtime<typeof Tab>;

export const makeLink = (): KabukiLink => Runtime.make(Tab);

const told =
  (link: KabukiLink) => (message: Parameters<KabukiLink['root']['send']>[0]) =>
    Effect.sync(() => void link.root.send(message));

export const linkCalls = (link: KabukiLink): LinkCalls => {
  const tell = told(link);
  return {
    link: () =>
      Stream.unwrap(Effect.map(link.changes, Stream.fromQueue)).pipe(
        Stream.map(() => linkNow(link.root)),
        Stream.changesWith(
          (a, b) =>
            a.status === b.status &&
            a.name === b.name &&
            a.devtools === b.devtools &&
            a.url === b.url &&
            a.reason === b.reason,
        ),
      ),
    takeOver: () => tell({ _tag: 'TookOver' }),
    rename: (asked) =>
      tell({ _tag: 'Renamed', name: asked.name ?? readableName() }),
    retry: () => tell({ _tag: 'Retried' }),
    dialAt: (asked) => tell({ ...asked, _tag: 'Moved' }),
  };
};
