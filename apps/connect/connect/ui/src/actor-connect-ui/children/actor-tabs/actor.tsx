import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { View, useChildren } from '@kestack/kabuki/react';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
} from '../../../replica/index.ts';
import {
  Assistant,
  AssistantView,
  needsAnswer,
  needsSignIn,
} from './children/actor-assistant/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import { App, AppView, fullScreenApp } from './children/actor-app/index.ts';
import { computersSeen } from '../../shared/index.ts';
import {
  followAddress,
  forget,
  goInstead,
  keepCode,
  leaveJustClosed,
  sayReady,
  showAddress,
  update,
} from './effects.ts';
import { TabsShape } from './shape.ts';
import {
  addressOf,
  closedBy,
  appFiles,
  goneApps,
  isLoading,
  isPrimary,
  isUsesShown,
  openedApps,
  placeAt,
  placeInstead,
  releaseOf,
  shownChat,
  shownComputer,
  shownApp,
  shownThing,
  startedUpdate,
  waitingUpdates,
  yourApps,
} from './shared/index.ts';
import type { Place, Started } from './shared/index.ts';
import { Body } from './view/index.ts';

type Model = InstanceOf<typeof TabsShape>['model'];

const without = (
  started: ReadonlyArray<typeof Started.Type>,
  which: string,
) => {
  const left = started.filter((one) => one.which !== which);
  return left.length === 0
    ? ({ _tag: 'Still' } as const)
    : ({ _tag: 'Updating', started: left } as const);
};

const NOWHERE_YET = {
  at: { _tag: 'Computers' },
  assistant: {
    _tag: 'Assistant',
    computerId: null,
    chatId: null,
    isUses: false,
  },
  justClosed: null,
  opened: [],
} as const;

const wentTo = (
  { assistant, opened }: Pick<Model, 'assistant' | 'opened'>,
  to: Place,
): Omit<Model, 'notUpdated'> => ({
  at: to,
  assistant: to._tag === 'Assistant' ? to : assistant,
  justClosed: closedBy(assistant, to),
  opened:
    to._tag === 'OpenApp' && !opened.includes(to.app)
      ? [...opened, to.app]
      : opened,
});

export const Tabs = TabsShape.build({
  init: ({ address }) => ({
    model: { ...wentTo(NOWHERE_YET, placeAt(address)), notUpdated: null },
    state: { _tag: 'Still' },
  }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    news: KnownNews.read(({ props }) => ({ account: props.account.id })),
  },
  workers: {
    sayReady: { while: (self) => !isLoading(self), run: sayReady },
    showAddress: {
      each: ({ model: { at } }) => [addressOf(at)],
      run: showAddress,
    },
    followAddress: { run: followAddress },
    goInstead: {
      each: (self) =>
        placeInstead(self) === null ? [] : [addressOf(self.model.at)],
      run: goInstead,
    },
    leaveJustClosed: {
      each: ({ model: { justClosed } }) =>
        justClosed === null ? [] : [justClosed],
      run: leaveJustClosed,
    },
    forget: { each: goneApps, run: forget },
    keepCode: { each: appFiles, run: keepCode },
  },
  on: {
    Went: ({ to }, { model }) => ({ model: wentTo(model, to) }),
    ReloadAsked: (_, { props: { account } }) => ({
      command: [
        KnownComputers.refresh({ account: account.id }),
        KnownApps.refresh({ account: account.id }),
      ],
    }),
    ThingShown: ({ app, thing }, { model }) =>
      shownApp(model) === app
        ? { model: { at: { _tag: 'OpenApp', app, thing } } }
        : {},
    JustClosedLeft: () => ({ model: { justClosed: null } }),
    ChatGone: ({ chatId }, { model: { at, assistant, justClosed } }) => {
      if (justClosed === chatId) return { model: { justClosed: null } };
      if (assistant.chatId !== chatId) return {};
      const closed = { ...assistant, chatId: null, isUses: false };
      return {
        model: {
          assistant: closed,
          at: at._tag === 'Assistant' ? closed : at,
        },
      };
    },
    AppGone: ({ app }, { model }) => ({
      model: {
        opened: model.opened.filter((id) => id !== app),
        ...(shownApp(model) === app
          ? { at: { _tag: 'Computers' as const } }
          : {}),
      },
    }),
  },
  states: {
    Still: {
      on: {
        UpdateAsked: ({ which }, { data }) => ({
          model: { notUpdated: null },
          state: {
            _tag: 'Updating',
            started: [startedUpdate({ data }, which)],
          },
        }),
      },
    },
    Updating: {
      workers: {
        update: {
          each: ({ state }) => state.started.map(({ which }) => which),
          run: update,
        },
      },
      on: {
        UpdateAsked: ({ which }, { state: { started }, data }) =>
          started.some((one) => one.which === which)
            ? {}
            : {
                model: { notUpdated: null },
                state: {
                  _tag: 'Updating',
                  started: [...started, startedUpdate({ data }, which)],
                },
              },
        Updated: ({ which }, { state: { started }, props: { account } }) => ({
          state: without(started, which),
          command: [
            KnownComputers.refresh({ account: account.id }),
            KnownApps.refresh({ account: account.id }),
          ],
        }),
        NotUpdated: ({ which, why }, { state: { started } }) => ({
          model: { notUpdated: { which, why } },
          state: without(started, which),
        }),
      },
    },
  },
  children: {
    computers: Actor.child(Computers, {
      props: (self) => ({
        account: self.props.account,
        accounts: self.props.accounts,
        switchingTo: self.props.switchingTo,
        accountProblem: self.props.accountProblem,
        connections: self.props.connections,
        at: self.model.at,
        updates: waitingUpdates(self),
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        UpdateAsked: ({ which }) => ({ _tag: 'UpdateAsked', which }),
      },
    }),
    assistant: Actor.child(Assistant, {
      each: computersSeen,
      key: ({ computerId }) => computerId,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computer: self.row,
        computers: computersSeen(self),
        apps: yourApps(self),
        isPrimary: isPrimary(self, self.row),
        chatId:
          shownComputer(self)?.computerId === self.row.computerId
            ? shownChat(self)
            : null,
        isUses:
          self.model.at._tag === 'Assistant' &&
          shownComputer(self)?.computerId === self.row.computerId &&
          isUsesShown(self),
        justClosed:
          shownComputer(self)?.computerId === self.row.computerId
            ? self.model.justClosed
            : null,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        ChatGone: ({ chatId }) => ({ _tag: 'ChatGone', chatId }),
      },
    }),
    apps: Actor.child(App, {
      each: openedApps,
      key: ({ id }) => id,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        downloads: self.props.downloads,
        app: self.row,
        isShown: shownApp(self.model) === self.row.id,
        thing: shownThing(self.model, self.row),
        release: releaseOf(
          self,
          self.props.connections,
          waitingUpdates(self),
          self.row.id,
        ),
      }),
      emits: {
        UpdateAsked: (_, app) => ({ _tag: 'UpdateAsked', which: app }),
        ThingShown: ({ thing }, app) => ({ _tag: 'ThingShown', app, thing }),
      },
    }),
  },
});

export const TabsView = View.make(Tabs, (self) => {
  const fullScreen = useChildren(self.children.apps, fullScreenApp);
  const asks = useChildren(self.children.assistant, needsAnswer);
  const signIns = useChildren(self.children.assistant, needsSignIn);
  return (
    <Body
      {...self}
      fullScreen={fullScreen}
      computers={<ComputersView instance={self.children.computers} />}
      hasQuestion={asks.includes(true)}
      hasSignInWaiting={signIns.includes(true)}
      assistant={self.children.assistant
        .filter(({ key }) => key === shownComputer(self)?.computerId)
        .map((one) => (
          <AssistantView key={one.key} instance={one} />
        ))}
      openApps={self.children.apps.map((one) => ({
        app: one.key,
        page: <AppView instance={one} />,
      }))}
    />
  );
});
