import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { create, revoke } from './commands.ts';
import { DEFAULT_NAME, type McpShape } from './shared/index.ts';

export const init: InitOf<typeof McpShape> = ({ account }) => ({
  model: { account, url: null },
  state: { _tag: 'Loading' },
});

const listed = {
  creating: false,
  failed: null,
  shown: null,
  revoking: [],
} as const;

export const updates: UpdatesOf<typeof McpShape> = {
  UrlFound: ({ url }) => ({ model: { url } }),
};

export const loadingUpdates: UpdatesOf<typeof McpShape, 'Loading'> = {
  TokensListed: ({ tokens }) => ({
    state: { _tag: 'Listed', tokens, ...listed },
  }),
  TokensUnreachable: ({ reason }) => ({
    state: { _tag: 'Unreachable', reason },
  }),
};

export const unreachableUpdates: UpdatesOf<typeof McpShape, 'Unreachable'> = {
  RetryChosen: () => ({ state: { _tag: 'Loading' } }),
};

export const listedUpdates: UpdatesOf<typeof McpShape, 'Listed'> = {
  CreateChosen: ({ name }, { state, model }) =>
    state.creating
      ? {}
      : {
          state: { ...state, creating: true, failed: null, shown: null },
          command: create({
            account: model.account,
            name: name.trim() === '' ? DEFAULT_NAME : name.trim(),
          }),
        },
  TokenCreated: ({ created, tokens }, { state }) => ({
    state: { ...state, tokens, creating: false, shown: created },
  }),
  CreateFailed: ({ reason }, { state }) => ({
    state: { ...state, creating: false, failed: reason },
  }),
  TokenPutAway: (_, { state }) => ({ state: { ...state, shown: null } }),
  RevokeChosen: ({ id }, { state, model }) =>
    state.revoking.includes(id)
      ? {}
      : {
          state: {
            ...state,
            failed: null,
            revoking: [...state.revoking, id],
            shown: state.shown?.id === id ? null : state.shown,
          },
          command: revoke({ account: model.account, id }),
        },
  RevokeEnded: ({ id, reason, tokens }, { state }) => ({
    state: {
      ...state,
      tokens: tokens ?? state.tokens,
      failed: reason,
      revoking: state.revoking.filter((each) => each !== id),
    },
  }),
};
