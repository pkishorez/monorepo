import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import { Connections } from './children/actor-connections/index.ts';
import { Files } from './children/actor-files/index.ts';
import { isLoading, Tabs, TabsView } from './children/actor-tabs/index.ts';
import { feel, open, watchAccounts } from './effects.ts';
import { ConnectUiShape } from './shape.ts';
import { withConnection } from './shared/index.ts';
import { Body } from './view/index.ts';

export const ConnectUi = ConnectUiShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
  workers: { feel: { run: feel } },
  states: {
    Opening: {
      workers: { open: { run: open } },
      on: {
        Opened: ({ address, who, connectServer }) => ({
          state: {
            _tag: 'Open',
            address,
            who,
            connections: { connectServer, computers: {} },
            downloads: [],
          },
        }),
        OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
      },
    },
    Failed: {
      on: { TryAsked: () => ({ state: { _tag: 'Opening' } }) },
    },
    Open: {
      workers: { accounts: { run: watchAccounts } },
      on: {
        AccountsTold: ({ who }, { state }) => ({ state: { ...state, who } }),
        ConnectionSaid: ({ computerId, connection }, { state }) => ({
          state: {
            ...state,
            connections: withConnection(
              state.connections,
              computerId,
              connection,
            ),
          },
        }),
        DownloadsTold: ({ downloads }, { state }) => ({
          state: { ...state, downloads },
        }),
      },
      children: {
        connections: Actor.child(Connections, {
          props: ({ state: { who, connections } }) => ({
            account: who.account,
            connections,
          }),
          emits: {
            Said: ({ computerId, connection }) => ({
              _tag: 'ConnectionSaid',
              computerId,
              connection,
            }),
          },
        }),
        files: Actor.child(Files, {
          props: ({ state: { who, connections } }) => ({
            account: who.account,
            connections,
          }),
          emits: {
            Told: ({ downloads }) => ({ _tag: 'DownloadsTold', downloads }),
          },
        }),
        tabs: Actor.child(Tabs, {
          input: ({ state: { address } }) => ({ address }),
          props: ({ state: { who, connections, downloads } }) => ({
            account: who.account,
            accounts: who.accounts,
            switchingTo: who.switchingTo,
            accountProblem: who.problem,
            connections,
            downloads,
          }),
        }),
      },
    },
  },
});

export const ConnectUiView = View.make(ConnectUi, (self) => {
  const isTabsLoading = useChild(
    self._tag === 'Open' ? self.children.tabs : undefined,
    isLoading,
  );
  return (
    <Body
      {...self}
      isLoading={self._tag === 'Opening' || isTabsLoading === true}
      tabs={
        self._tag === 'Open' ? <TabsView instance={self.children.tabs} /> : null
      }
    />
  );
});
