import { View } from '@kestack/kabuki/react';
import { hearLink } from './effects.ts';
import { RemoteShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Remote = RemoteShape.build({
  init: () => ({
    model: { link: { status: 'off', name: null, devtools: null } },
  }),
  on: {
    Heard: ({ link }) => ({ model: { link } }),
  },
  workers: {
    link: { while: ({ props }) => props.awake, run: hearLink },
  },
});

export const RemoteView = View.make(Remote, (self) => <Body {...self} />);
