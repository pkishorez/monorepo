import { View } from '@kestack/kabuki/react';
import {
  FilesWanted,
  KnownComputers,
  KnownReleases,
} from '../../../../../replica/index.ts';
import { showFrame } from './effects.ts';
import { OpenAppShape } from './shape.ts';
import { frameVersions } from './shared/index.ts';
import { Body } from './view/index.ts';

export const OpenApp = OpenAppShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
  data: {
    computers: KnownComputers.read(({ props }) => ({
      account: props.account.id,
    })),
    releases: KnownReleases.read(({ props }) => ({
      account: props.account.id,
    })),
    files: FilesWanted.read(({ props }) => ({ account: props.account.id })),
  },
  workers: { frame: { each: frameVersions, run: showFrame } },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    FrameShown: ({ version }) => ({
      state: { _tag: 'Shown', version, isFullScreen: false },
    }),
    FrameFailed: ({ version, why }) => ({
      state: { _tag: 'Failed', version, why },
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
