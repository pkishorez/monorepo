import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  KnownComputers,
  KnownReleases,
  SetApp,
  UpdateEverything,
} from '../../../replica/index.ts';
import { OpenApp, OpenAppView } from './children/actor-open-app/index.ts';
import { AppsShape } from './shape.ts';
import { onlineReaches, openedApp } from './shared/index.ts';
import { Body } from './view/index.ts';

const said = {
  done: () => ({ _tag: 'ChangeKept' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'ChangeRefused', why: message }) as const,
};

export const Apps = AppsShape.build({
  init: () => ({ model: { opened: null, refused: null } }),
  data: {
    releases: KnownReleases.read(() => ({})),
    known: KnownComputers.read(() => ({})),
  },
  on: {
    ComputerTurned: ({ id, computerId, enabled }, seen) => ({
      model: { refused: null },
      command: SetApp.run(
        {
          computerId,
          app: id,
          on: enabled,
          tell: onlineReaches(seen, computerId),
        },
        said,
      ),
    }),
    UpdateAsked: (_, seen) => ({
      model: { refused: null },
      command: UpdateEverything.run({ tell: onlineReaches(seen) }, said),
    }),
    AppOpened: ({ id }) => ({ model: { opened: id } }),
    AppClosed: () => ({ model: { opened: null } }),
    ChangeKept: () => ({}),
    ChangeRefused: ({ why }) => ({ model: { refused: why } }),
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
