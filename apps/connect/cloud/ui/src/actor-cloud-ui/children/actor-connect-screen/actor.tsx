import { View } from '@kestack/kabuki/react';
import { KnownRelease } from '../../../replica/index.ts';
import {
  askAgain,
  reloadPage,
  reset,
  showPage,
  tellLong,
  update,
  watchDownload,
} from './effects.ts';
import { ConnectScreenShape } from './shape.ts';
import { hasMoved, hasNothingToOpen, whichConnect } from './shared/index.ts';
import { Body } from './view/index.ts';

const OPENING = { _tag: 'Opening', getting: null, isLong: false } as const;

export const ConnectScreen = ConnectScreenShape.build({
  init: () => ({ state: OPENING }),
  data: {
    release: KnownRelease.read(({ props }) => ({ account: props.account.id })),
  },
  workers: {
    page: {
      each: (now) => {
        const { state } = now;
        if (state._tag === 'Shown') return [state.which];
        const which = whichConnect(now);
        return which === null ||
          state._tag === 'Updating' ||
          state._tag === 'Resetting' ||
          ((state._tag === 'Failed' || state._tag === 'Broken') &&
            state.which === which)
          ? []
          : [which];
      },
      run: showPage,
    },
    askAgain: { while: hasNothingToOpen, run: askAgain },
  },
  on: {
    PageShown: ({ which }) => ({ state: { _tag: 'Shown', which } }),
    PageFailed: ({ which, why }) => ({ state: { _tag: 'Failed', which, why } }),
    PageBroke: ({ which, why }) => ({
      state: { _tag: 'Broken', which, why, notReset: null },
    }),
    AccountAsked: ({ ask }) => ({ emit: { _tag: 'AccountAsked', ask } }),
  },
  states: {
    Opening: {
      workers: {
        download: { run: watchDownload },
        tellLong: { while: ({ state }) => !state.isLong, run: tellLong },
      },
      on: {
        PartSeen: ({ part }, { state }) => ({
          state: { ...state, getting: { part } },
        }),
        DownloadEnded: (_, { state }) => ({
          state: { ...state, getting: null },
        }),
        TookLong: (_, { state }) => ({ state: { ...state, isLong: true } }),
        TryAsked: (_, { props: { account } }) => ({
          command: KnownRelease.refresh({ account: account.id }),
        }),
      },
    },
    Shown: {
      workers: { reloadPage: { while: hasMoved, run: reloadPage } },
      on: { Reloaded: () => ({ state: OPENING }) },
    },
    Failed: {
      on: {
        TryAsked: (_, { props: { account } }) => ({
          state: OPENING,
          command: KnownRelease.refresh({ account: account.id }),
        }),
        UpdateAsked: (_, { state: { which } }) => ({
          state: { _tag: 'Updating', which },
        }),
      },
    },
    Updating: {
      workers: { update: { each: ({ state }) => [state.which], run: update } },
      on: { Updated: () => ({ state: OPENING }) },
    },
    Broken: {
      on: {
        TryAsked: (_, { props: { account } }) => ({
          state: OPENING,
          command: KnownRelease.refresh({ account: account.id }),
        }),
        ResetAsked: (_, { state: { which, why } }) => ({
          state: { _tag: 'Resetting', which, why },
        }),
      },
    },
    Resetting: {
      workers: { reset: { run: reset } },
      on: {
        Reloaded: () => ({ state: OPENING }),
        NotReset: ({ why }, { state }) => ({
          state: { ...state, _tag: 'Broken', notReset: why },
        }),
      },
    },
  },
});

export const ConnectScreenView = View.make(ConnectScreen, (self) => (
  <Body {...self} />
));
