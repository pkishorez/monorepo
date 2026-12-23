import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AppCatalog,
  Choose,
  ChosenApps,
  KnownComputers,
} from '../../../replica/index.ts';
import { OpenApp, OpenAppView } from './children/actor-open-app/index.ts';
import { checkWithCloud } from './effects.ts';
import { AppsShape } from './shape.ts';
import { chosenWith, onlineReaches, openedApp } from './shared/index.ts';
import type { Change } from './shared/index.ts';
import { Body } from './view/index.ts';

const choose = (change: Change, seen: Parameters<typeof chosenWith>[0]) => {
  const next = chosenWith(seen, change);
  return next === null
    ? {}
    : {
        model: { refused: null },
        command: Choose.run(next, {
          done: () => ({ _tag: 'ChoiceKept' }) as const,
          failed: ({ message }) =>
            ({ _tag: 'ChoiceRefused', why: message }) as const,
        }),
      };
};

export const Apps = AppsShape.build({
  init: () => ({ model: { opened: null, refused: null } }),
  data: {
    catalog: AppCatalog.read(() => ({})),
    chosen: ChosenApps.read(() => ({})),
    known: KnownComputers.read(() => ({})),
  },
  on: {
    ComputerTurned: (change, seen) => choose(change, seen),
    NewComputersTurned: (change, seen) => choose(change, seen),
    AppUpdated: (change, seen) => choose(change, seen),
    AppRemoved: (change, seen) => choose(change, seen),
    AppOpened: ({ id }) => ({ model: { opened: id } }),
    AppClosed: () => ({ model: { opened: null } }),
    ChoiceKept: (_, seen) => ({
      command: checkWithCloud({ at: onlineReaches(seen) }),
    }),
    ChoiceRefused: ({ why }) => ({
      model: { refused: why },
      command: ChosenApps.refresh({}),
    }),
  },
  children: {
    openApp: Actor.child(OpenApp, {
      each: (seen) => openedApp(seen, seen.model),
      key: ({ id }) => id,
      input: ({ row }) => ({
        id: row.id,
        computerId: row.computers[0]?.computerId ?? '',
      }),
      props: ({ row }) => ({ name: row.name, computers: row.computers }),
    }),
  },
});

export const AppsView = View.make(Apps, (self) => (
  <Body
    {...self}
    opened={self.children.openApp.map((one) => (
      <OpenAppView key={one.key} instance={one} />
    ))}
  />
));
