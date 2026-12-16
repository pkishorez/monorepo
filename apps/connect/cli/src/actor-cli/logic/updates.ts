import { Equal } from 'effect';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type CliShape, refusalsAfterSignOut } from './shared/index.js';

export const init: InitOf<typeof CliShape> = (input) => ({
  model: {
    ...input,
    address: null,
    runs: [],
    plugins: {},
    routes: {},
    reportsAsked: 0,
    restartsAsked: {},
    updateAskedAt: null,
    answeredAt: null,
    off: [],
    signIn: { at: null, refusals: 0 },
  },
  state: { _tag: 'SigningIn', who: null },
});

export const updates: UpdatesOf<typeof CliShape> = {
  AgentsOffChanged: ({ off }) => ({ model: { off: [...off] } }),
  StopRequested: (_, { state }) =>
    state._tag === 'Stopped'
      ? {}
      : { state: { _tag: 'Stopped', why: { _tag: 'Requested' } } },
};

export const signingInUpdates: UpdatesOf<typeof CliShape, 'SigningIn'> = {
  SignedIn: ({ who }, { model, at }) => ({
    model: { signIn: { ...model.signIn, at } },
    state: { _tag: 'SignedIn', who },
  }),
  SignInFailed: ({ reason }) => ({
    state: { _tag: 'Stopped', why: { _tag: 'Failed', reason } },
  }),
};

export const signedInUpdates: UpdatesOf<typeof CliShape, 'SignedIn'> = {
  SignedOut: (_, data) => ({
    model: {
      address: null,
      runs: [],
      plugins: {},
      routes: {},
      restartsAsked: {},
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
  PluginsListed: ({ plugins }, { model, at }) =>
    Equal.equals(model.runs, plugins) && model.answeredAt !== null
      ? {}
      : { model: { runs: plugins, answeredAt: model.answeredAt ?? at } },
  PluginsChanged: ({ plugins, routes }) => ({
    model: { plugins, routes },
  }),
  ReportRequested: (_, { model }) => ({
    model: { reportsAsked: model.reportsAsked + 1 },
  }),
  RestartAsked: ({ plugin }, { model }) => ({
    model: {
      restartsAsked: {
        ...model.restartsAsked,
        [plugin]: (model.restartsAsked[plugin] ?? 0) + 1,
      },
    },
  }),
  TunnelAddressChanged: ({ url, key }) => ({
    model: { address: { url, key } },
  }),
  TunnelFailed: ({ reason }) => ({
    state: { _tag: 'Stopped', why: { _tag: 'Failed', reason } },
  }),
  UpdateAsked: (_, { model, at }) =>
    model.updateAskedAt === null ? { model: { updateAskedAt: at } } : {},
  RestartDue: () => ({
    state: { _tag: 'Stopped', why: { _tag: 'Updating' } },
  }),
};
