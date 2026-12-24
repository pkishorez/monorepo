import { Actor } from '@kestack/kabuki';
import { View, useChildren } from '@kestack/kabuki/react';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import {
  fullScreenApp,
  OpenApp,
  OpenAppView,
} from './children/actor-open-app/index.ts';
import { forget, goBack, keepCode } from './effects.ts';
import { releasesSeen } from '../../shared/index.ts';
import { TabsShape } from './shape.ts';
import { appVersions, goneApps, openedApps, shownApp } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Tabs = TabsShape.build({
  init: () => ({
    model: { at: { _tag: 'Computers' }, opened: [] },
  }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  workers: {
    back: { while: ({ model }) => model.at._tag !== 'Computers', run: goBack },
    forget: { each: goneApps, run: forget },
    keepCode: { each: appVersions, run: keepCode },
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
    AccountAsked: ({ ask }, { data }) => ({
      emit: {
        _tag: 'AccountAsked',
        ask,
        apps: (releasesSeen({ data })?.apps ?? []).map(({ id }) => id),
      },
    }),
  },
  children: {
    computers: Actor.child(Computers, {
      props: ({
        model,
        props: { account, accounts, switchingTo, connections },
      }) => ({
        account,
        accounts,
        switchingTo,
        connections,
        at: model.at,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        AccountAsked: ({ ask }) => ({ _tag: 'AccountAsked', ask }),
      },
    }),
    openApps: Actor.child(OpenApp, {
      each: openedApps,
      key: ({ id }) => id,
      props: ({ row, model, props: { account, connections, downloads } }) => ({
        account,
        connections,
        downloads,
        app: row,
        isShown: shownApp(model) === row.id,
      }),
      emits: { Went: ({ to }) => ({ _tag: 'Went', to }) },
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
