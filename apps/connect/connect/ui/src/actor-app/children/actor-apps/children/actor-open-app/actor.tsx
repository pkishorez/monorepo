import { View } from '@kestack/kabuki/react';
import { ComputerApps } from '../../../../../replica/index.ts';
import { showFrame } from './effects.ts';
import { OpenAppShape } from './shape.ts';
import { frameKeys, shownComputer } from './shared/index.ts';
import { Body } from './view/index.ts';

export const OpenApp = OpenAppShape.build({
  init: ({ id, computerId }) => ({ model: { id, computerId, why: null } }),
  data: {
    apps: ComputerApps.read((seen) => {
      const { address, key } = shownComputer(seen);
      return { address, key };
    }),
  },
  on: {
    ComputerPicked: ({ computerId }) => ({ model: { computerId, why: null } }),
    FrameFailed: ({ why }) => ({ model: { why } }),
  },
  workers: {
    frame: { each: frameKeys, run: showFrame },
  },
});

export const OpenAppView = View.make(OpenApp, (self) => <Body {...self} />);
