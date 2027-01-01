import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Microphone } from './capabilities/microphone/contract/index.ts';
import { microphoneLayer } from './capabilities/microphone/real/index.ts';
import { Connections } from './children/actor-connections/index.ts';
import { Files } from './children/actor-files/index.ts';
import { Tabs, TabsView } from './children/actor-tabs/index.ts';
import {
  followMicrophone,
  followPointer,
  followReduceMotion,
  open,
  sayReady,
  watchAccounts,
} from './effects.ts';
import { ConnectUiShape } from './shape.ts';
import { began, heard, left, withConnection } from './shared/index.ts';
import { Body } from './view/index.ts';

export const ConnectUi = ConnectUiShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
  workers: { reduceMotion: { run: followReduceMotion } },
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
            hasMicrophone: false,
            isTouch: false,
            talk: null,
          },
        }),
        OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
      },
    },
    Failed: {
      workers: { sayReady: { run: sayReady } },
      on: { TryAsked: () => ({ state: { _tag: 'Opening' } }) },
    },
    Open: {
      provides: { capabilities: [Microphone], layer: microphoneLayer },
      workers: {
        accounts: { run: watchAccounts },
        microphone: { run: followMicrophone },
        pointer: { run: followPointer },
      },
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
        MicrophoneTold: ({ isThere }, { state }) => ({
          state: { ...state, hasMicrophone: isThere },
        }),
        PointerTold: ({ isTouch }, { state }) => ({
          state: { ...state, isTouch },
        }),
        TalkBegan: ({ talk }, { state }) => ({
          state: { ...state, talk: began(talk) },
        }),
        TalkHeard: (now, { state }) => ({
          state: { ...state, talk: heard(state.talk, now) },
        }),
        TalkLeft: ({ talkId }, { state }) => ({
          state: { ...state, talk: left(state.talk, talkId) },
        }),
        TalkDropped: (_, { state }) =>
          state.talk === null
            ? {}
            : {
                state: { ...state, talk: { ...state.talk, isDropped: true } },
              },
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
          props: ({
            state: { who, connections, downloads, hasMicrophone, isTouch },
          }) => ({
            account: who.account,
            accounts: who.accounts,
            switchingTo: who.switchingTo,
            accountProblem: who.problem,
            connections,
            downloads,
            hasMicrophone,
            isTouch,
          }),
        }),
      },
    },
  },
});

export const ConnectUiView = View.make(ConnectUi, (self) => (
  <Body
    {...self}
    tabs={
      self._tag === 'Open' ? <TabsView instance={self.children.tabs} /> : null
    }
  />
));
