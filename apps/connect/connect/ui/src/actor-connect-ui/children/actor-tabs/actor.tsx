import { Actor } from '@kestack/kabuki';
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
} from './children/actor-assistant/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import {
  fullScreenApp,
  OpenApp,
  OpenAppView,
} from './children/actor-open-app/index.ts';
import { computersSeen } from '../../shared/index.ts';
import { forget, goBack, keepCode, update } from './effects.ts';
import { TabsShape } from './shape.ts';
import {
  backKey,
  appFiles,
  goneApps,
  isPrimary,
  openedApps,
  releaseOf,
  shownChat,
  shownComputer,
  shownApp,
  shownThing,
  startedUpdate,
  waitingUpdates,
  yourApps,
} from './shared/index.ts';
import type { Started } from './shared/index.ts';
import { Body } from './view/index.ts';

const without = (
  started: ReadonlyArray<typeof Started.Type>,
  which: string,
) => {
  const left = started.filter((one) => one.which !== which);
  return left.length === 0
    ? ({ _tag: 'Still' } as const)
    : ({ _tag: 'Updating', started: left } as const);
};

export const Tabs = TabsShape.build({
  init: () => ({
    model: {
      at: { _tag: 'Computers' },
      assistant: { _tag: 'Assistant', computerId: null, chatId: null },
      opened: [],
      notUpdated: null,
    },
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
    back: {
      each: ({ model: { at } }) =>
        at._tag === 'Computers' ? [] : [backKey(at)],
      run: goBack,
    },
    forget: { each: goneApps, run: forget },
    keepCode: { each: appFiles, run: keepCode },
  },
  on: {
    Went: ({ to }, { model: { opened } }) => ({
      model: {
        at: to,
        ...(to._tag === 'Assistant' ? { assistant: to } : {}),
        opened:
          to._tag === 'OpenApp' && !opened.includes(to.app)
            ? [...opened, to.app]
            : opened,
      },
    }),
    ReloadAsked: (_, { props: { account } }) => ({
      command: [
        KnownComputers.refresh({ account: account.id }),
        KnownApps.refresh({ account: account.id }),
      ],
    }),
    ThingLeft: (_, { model: { at, assistant } }) =>
      at._tag === 'OpenApp' && at.thing !== null
        ? { model: { at: assistant } }
        : {},
    ChatGone: ({ chatId }, { model: { at, assistant } }) => {
      if (assistant.chatId !== chatId) return {};
      const closed = { ...assistant, chatId: null };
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
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        ChatGone: ({ chatId }) => ({ _tag: 'ChatGone', chatId }),
      },
    }),
    openApps: Actor.child(OpenApp, {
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
        ThingLeft: () => ({ _tag: 'ThingLeft' }),
      },
    }),
  },
});

export const TabsView = View.make(Tabs, (self) => {
  const fullScreen = useChildren(self.children.openApps, fullScreenApp);
  const asks = useChildren(self.children.assistant, needsAnswer);
  return (
    <Body
      {...self}
      fullScreen={fullScreen}
      computers={<ComputersView instance={self.children.computers} />}
      hasQuestion={asks.includes(true)}
      assistant={self.children.assistant
        .filter(({ key }) => key === shownComputer(self)?.computerId)
        .map((one) => (
          <AssistantView key={one.key} instance={one} />
        ))}
      openApps={self.children.openApps.map((one) => ({
        app: one.key,
        page: <OpenAppView instance={one} />,
      }))}
    />
  );
});
