import { Actor } from '@kestack/kabuki';
import { View, useChildren } from '@kestack/kabuki/react';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
} from '../../../replica/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import {
  fullScreenApp,
  OpenApp,
  OpenAppView,
} from './children/actor-open-app/index.ts';
import { forget, goBack, keepCode, update } from './effects.ts';
import { updateSeen } from '../../shared/index.ts';
import { TabsShape } from './shape.ts';
import {
  appFiles,
  appUpdate,
  goneApps,
  openedApps,
  shownApp,
  waitingUpdate,
} from './shared/index.ts';
import { Body } from './view/index.ts';

export const Tabs = TabsShape.build({
  init: () => ({
    model: { at: { _tag: 'Computers' }, opened: [], notUpdated: null },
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
    back: { while: ({ model }) => model.at._tag !== 'Computers', run: goBack },
    forget: { each: goneApps, run: forget },
    keepCode: { each: appFiles, run: keepCode },
  },
  on: {
    Went: ({ to }, { model: { opened } }) => ({
      model: {
        at: to,
        opened:
          to._tag === 'OpenApp' && !opened.includes(to.app)
            ? [...opened, to.app]
            : opened,
      },
    }),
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
        UpdateAsked: (_, { data }) => ({
          model: { notUpdated: null },
          state: { _tag: 'Updating', update: updateSeen({ data }) },
        }),
      },
    },
    Updating: {
      workers: { update: { run: update } },
      on: {
        Updated: (_, { props: { account } }) => ({
          state: { _tag: 'Still' },
          command: [
            KnownComputers.refresh({ account: account.id }),
            KnownApps.refresh({ account: account.id }),
          ],
        }),
        NotUpdated: ({ why }) => ({
          model: { notUpdated: why },
          state: { _tag: 'Still' },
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
        update: waitingUpdate(self),
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        UpdateAsked: () => ({ _tag: 'UpdateAsked' }),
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
        update: appUpdate(waitingUpdate(self), self.row),
      }),
      emits: { UpdateAsked: () => ({ _tag: 'UpdateAsked' }) },
    }),
  },
});

export const TabsView = View.make(Tabs, (self) => {
  const fullScreen = useChildren(self.children.openApps, fullScreenApp);
  return (
    <Body
      {...self}
      fullScreen={fullScreen}
      computers={<ComputersView instance={self.children.computers} />}
      openApps={self.children.openApps.map((one) => ({
        app: one.key,
        page: <OpenAppView instance={one} />,
      }))}
    />
  );
});
