import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  type Instance,
  sameComputers,
} from '../../server/rpc/heartbeat/contract/index.js';
import {
  type ConnectShape,
  idOf,
  idOfKey,
  instanceKeys,
  listedOf,
  officialOf,
  refusalsAfterSignOut,
  statusesAfter,
  withLocals,
  withStatus,
} from './shared/index.js';

type Model = InstanceOf<typeof ConnectShape>['model'];

const keptFor = <A>(
  record: Readonly<Record<string, A>>,
  keys: ReadonlyArray<string>,
): Record<string, A> =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => keys.includes(key)),
  );

const running = (
  model: Model,
  instances: ReadonlyArray<Instance>,
  refused: Model['refused'] = {},
) => {
  const listed = listedOf(instances);
  const next = { ...listed, refused: { ...refused, ...listed.refused } };
  const keys = instanceKeys({ ...model, ...next });
  return {
    ...next,
    statuses: statusesAfter(model, next),
    places: keptFor(model.places, keys),
    said: keptFor(model.said, keys),
  };
};

const isCurrent = (model: Model, key: string) =>
  instanceKeys(model).includes(key);

export const init: InitOf<typeof ConnectShape> = (input) => ({
  model: {
    ...input,
    address: null,
    instances: {},
    refused: {},
    statuses: {},
    computers: [],
    answeredAt: null,
    checkedAt: 0,
    restarts: {},
    reportsAsked: 0,
    signIn: { at: null, refusals: 0 },
    hostPort: null,
    places: {},
    said: {},
    locals: [],
  },
  state: { _tag: 'SigningIn', who: null },
});

export const updates: UpdatesOf<typeof ConnectShape> = {
  StopRequested: (_, { state }) =>
    state._tag === 'Stopped'
      ? {}
      : { state: { _tag: 'Stopped', why: { _tag: 'Requested' } } },
};

export const signingInUpdates: UpdatesOf<typeof ConnectShape, 'SigningIn'> = {
  SignedIn: ({ who }, { model, at }) => ({
    model: { signIn: { ...model.signIn, at } },
    state: { _tag: 'SignedIn', who },
  }),
  SignInFailed: ({ reason }) => ({
    state: { _tag: 'Stopped', why: { _tag: 'Failed', reason } },
  }),
};

export const signedInUpdates: UpdatesOf<typeof ConnectShape, 'SignedIn'> = {
  SignedOut: (_, data) => ({
    model: {
      address: null,
      instances: {},
      refused: {},
      statuses: {},
      computers: [],
      answeredAt: null,
      hostPort: null,
      places: {},
      said: {},
      signIn: {
        ...data.model.signIn,
        refusals: refusalsAfterSignOut(data.model, data.at),
      },
    },
    state: { _tag: 'SigningIn', who: data.state.who },
  }),
  ConnectionRemoved: () => ({
    state: { _tag: 'Stopped', why: { _tag: 'Removed' } },
  }),
  CliOutdated: ({ line }) => ({
    state: { _tag: 'Stopped', why: { _tag: 'Outdated', line } },
  }),
  InstancesChanged: ({ instances }, { model }) => ({
    model: running(model, withLocals(model, instances, model.locals)),
  }),
  LocalsListed: ({ locals }, { model }) => ({
    model: {
      ...running(
        model,
        withLocals(model, officialOf(model), locals),
        model.refused,
      ),
      locals,
    },
  }),
  CloudAnswered: ({ computers }, { model, at }) => ({
    model: sameComputers(model.computers, computers)
      ? { answeredAt: at, checkedAt: at }
      : { computers, answeredAt: at, checkedAt: at },
  }),
  AnswerAged: (_, { at }) => ({ model: { checkedAt: at } }),
  HostOpened: ({ port }) => ({ model: { hostPort: port } }),
  InstancePrepared: ({ key, port, token }, { model }) =>
    isCurrent(model, key)
      ? { model: { places: { ...model.places, [key]: { port, token } } } }
      : {},
  StatusSet: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? { model: { said: { ...model.said, [key]: status } } }
      : {},
  StatusChanged: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? {
          model: { statuses: withStatus(model.statuses, idOfKey(key), status) },
        }
      : {},
  ReportRequested: (_, { model }) => ({
    model: { reportsAsked: model.reportsAsked + 1 },
  }),
  RestartRequested: ({ plugin, name }, { model }) => {
    const id = idOf(plugin, name);
    if (!Object.hasOwn(model.instances, id)) return {};
    const restarts = { ...model.restarts, [id]: (model.restarts[id] ?? 0) + 1 };
    const keys = instanceKeys({ ...model, restarts });
    return {
      model: {
        restarts,
        statuses: model.instances[id]!.running
          ? withStatus(model.statuses, id, { _tag: 'Preparing' })
          : model.statuses,
        places: keptFor(model.places, keys),
        said: keptFor(model.said, keys),
      },
    };
  },
  TunnelAddressChanged: ({ url, key }) => ({
    model: { address: { url, key } },
  }),
  TunnelFailed: ({ reason }) => ({
    state: { _tag: 'Stopped', why: { _tag: 'Failed', reason } },
  }),
};
