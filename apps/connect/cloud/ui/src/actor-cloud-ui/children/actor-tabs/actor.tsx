import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import { OpenApp, OpenAppView } from './children/actor-open-app/index.ts';
import { forget } from './effects.ts';
import { TabsShape } from './shape.ts';
import { goneApps, openedApps, shownApp } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Tabs = TabsShape.build({
  init: () => ({
    model: { at: { _tag: 'Computers' }, opened: [], isChoosing: false },
  }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  workers: { forget: { each: goneApps, run: forget } },
  on: {
    Went: ({ to }, { model: { opened } }) => ({
      model: {
        at: to,
        isChoosing: false,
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
          ? { at: { _tag: 'Computers' as const }, isChoosing: false }
          : {}),
      },
    }),
    ChoiceAsked: () => ({ model: { isChoosing: true } }),
    ChoiceEnded: () => ({ model: { isChoosing: false } }),
    SignOutAsked: () => ({ emit: { _tag: 'SignOutAsked' } }),
  },
  children: {
    computers: Actor.child(Computers, {
      props: ({ model, props }) => ({ ...props, at: model.at }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        SignOutAsked: () => ({ _tag: 'SignOutAsked' }),
      },
    }),
    openApps: Actor.child(OpenApp, {
      each: openedApps,
      key: ({ id }) => id,
      props: ({ row, props, model }) => ({
        ...props,
        app: row,
        isChoosing: model.isChoosing && shownApp(model) === row.id,
      }),
      emits: {
        Went: ({ to }) => ({ _tag: 'Went', to }),
        ChoiceAsked: () => ({ _tag: 'ChoiceAsked' }),
        ChoiceEnded: () => ({ _tag: 'ChoiceEnded' }),
      },
    }),
  },
});

export const TabsView = View.make(Tabs, (self) => (
  <Body
    {...self}
    computers={<ComputersView instance={self.children.computers} />}
    openApps={self.children.openApps.map((one) => ({
      app: one.key,
      page: <OpenAppView instance={one} />,
    }))}
  />
));
