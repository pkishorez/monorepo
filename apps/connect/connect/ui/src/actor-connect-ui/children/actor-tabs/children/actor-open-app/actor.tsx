import { View } from '@kestack/kabuki/react';
import {
  BuildLocalApp,
  FilesWanted,
  KnownComputers,
  KnownApps,
} from '../../../../../replica/index.ts';
import { showFrame } from './effects.ts';
import { OpenAppShape } from './shape.ts';
import { buildAt, frameFiles } from './shared/index.ts';
import { Body } from './view/index.ts';

const answered = () => ({ _tag: 'BuildAnswered' }) as const;

const asksToBuild = (
  self: Parameters<typeof buildAt>[0],
  verb: 'Reload' | 'Stop',
) => {
  const at = buildAt(self);
  return at === null
    ? {}
    : {
        command: BuildLocalApp.run(
          { ...at, verb },
          { done: answered, failed: answered },
        ),
      };
};

export const OpenApp = OpenAppShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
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
    BuildAnswered: () => ({}),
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
