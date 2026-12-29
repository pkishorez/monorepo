import { View } from '@kestack/kabuki/react';
import {
  BuildLocalApp,
  FilesWanted,
  KnownComputers,
  KnownApps,
} from '../../../../../replica/index.ts';
import { showFrame } from './effects.ts';
import { OpenAppShape } from './shape.ts';
import { buildAt, frameFiles, lastBuiltAt } from './shared/index.ts';
import { Body } from './view/index.ts';

const asksToBuild = (
  self: Parameters<typeof buildAt>[0],
  verb: 'Reload' | 'Stop',
) => {
  const at = buildAt(self);
  const before = lastBuiltAt(self.props.release);
  return at === null
    ? {}
    : {
        model: { notBuilt: null },
        command: BuildLocalApp.run(
          { ...at, verb },
          {
            done: () => ({ _tag: 'BuildAnswered', notBuilt: null }) as const,
            failed: ({ message }) =>
              ({
                _tag: 'BuildAnswered',
                notBuilt:
                  verb === 'Stop'
                    ? null
                    : { why: message, lastBuiltAt: before },
              }) as const,
          },
        ),
      };
};

export const OpenApp = OpenAppShape.build({
  init: () => ({ model: { notBuilt: null }, state: { _tag: 'Opening' } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    apps: KnownApps.read(({ props }) => ({
      account: props.account.id,
    })),
    files: FilesWanted.read(({ props }) => ({ account: props.account.id })),
  },
  workers: { frame: { each: frameFiles, run: showFrame } },
  on: {
    CheckAsked: (_, { props: { account } }) => ({
      command: KnownApps.refresh({ account: account.id }),
    }),
    UpdateAsked: (_, self) =>
      self.props.release.local === undefined
        ? { emit: { _tag: 'UpdateAsked' } }
        : asksToBuild(self, 'Reload'),
    StopBuildAsked: (_, self) => asksToBuild(self, 'Stop'),
    ThingClosed: (_, { props: { thing } }) =>
      thing === null ? {} : { emit: { _tag: 'ThingLeft' } },
    BuildAnswered: ({ notBuilt }) => ({ model: { notBuilt } }),
    FrameShown: ({ sha256 }) => ({
      state: { _tag: 'Shown', sha256, isFullScreen: false },
    }),
    FrameFailed: ({ sha256, why }) => ({
      state: { _tag: 'Failed', sha256, why },
    }),
  },
  states: {
    Opening: {},
    Shown: {
      on: {
        FullScreenSaid: ({ isOn }, { state }) => ({
          state: { ...state, isFullScreen: isOn },
        }),
      },
    },
    Failed: {
      on: { TryAsked: () => ({ state: { _tag: 'Opening' } }) },
    },
  },
});

export const OpenAppView = View.make(OpenApp, (self) => <Body {...self} />);
