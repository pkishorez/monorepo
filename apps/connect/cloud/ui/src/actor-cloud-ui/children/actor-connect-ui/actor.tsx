import { View } from '@kestack/kabuki/react';
import { KnownRelease } from '../../../replica/index.ts';
import { askAgain, reloadPage, reset, showPage, update } from './effects.ts';
import { ConnectUiShape } from './shape.ts';
import { hasMoved, hasNoComputer, whichConnect } from './shared/index.ts';
import { Body } from './view/index.ts';

export const ConnectUi = ConnectUiShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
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
    firstComputer: { while: hasNoComputer, run: askAgain },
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
      on: {
        TryAsked: (_, { props: { account } }) => ({
          command: KnownRelease.refresh({ account: account.id }),
        }),
      },
    },
    Shown: {
      workers: { reloadPage: { while: hasMoved, run: reloadPage } },
      on: { Reloaded: () => ({ state: { _tag: 'Opening' } }) },
    },
    Failed: {
      on: {
        TryAsked: (_, { props: { account } }) => ({
          state: { _tag: 'Opening' },
          command: KnownRelease.refresh({ account: account.id }),
        }),
        UpdateAsked: (_, { state: { which } }) => ({
          state: { _tag: 'Updating', which },
        }),
      },
    },
    Updating: {
      workers: { update: { each: ({ state }) => [state.which], run: update } },
      on: { Updated: () => ({ state: { _tag: 'Opening' } }) },
    },
    Broken: {
      on: {
        TryAsked: (_, { props: { account } }) => ({
          state: { _tag: 'Opening' },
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
        Reloaded: () => ({ state: { _tag: 'Opening' } }),
        NotReset: ({ why }, { state }) => ({
          state: { ...state, _tag: 'Broken', notReset: why },
        }),
      },
    },
  },
});

export const ConnectUiView = View.make(ConnectUi, (self) => <Body {...self} />);
