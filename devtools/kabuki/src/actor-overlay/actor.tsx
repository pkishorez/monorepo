import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  Inspector,
  InspectorView,
  isCard,
} from './children/actor-inspector/index.ts';
import { Link, LinkView } from './children/actor-link/index.ts';
import { keep } from './effects.ts';
import { OverlayShape } from './shape.ts';
import { widthWithin } from './shared/index.ts';
import type { Kept } from './shared/index.ts';
import { Body } from './view/index.ts';

const turned = (
  shown: Kept['shown'],
  { width, button }: InstanceOf<typeof OverlayShape>['model'],
) => ({
  state: { _tag: shown },
  command: keep({ shown, width, button }),
});

export const Overlay = OverlayShape.build({
  init: ({ shown, ...model }) => ({
    model: { ...model, mark: { _tag: 'Nothing' } },
    state: { _tag: shown },
  }),
  on: {
    Resized: ({ width }, { model, state }) => ({
      model: { width: widthWithin(width) },
      command: keep({
        shown: state._tag,
        width: widthWithin(width),
        button: model.button,
      }),
    }),
    Moved: ({ to }, { model, state }) => ({
      model: { button: to },
      command: keep({
        shown: state._tag,
        width: model.width,
        button: to,
      }),
    }),
    Marked: ({ mark }) => ({ model: { mark } }),
  },
  children: {
    link: Actor.child(Link, {
      props: ({ state }) => ({ awake: state._tag !== 'Closed' }),
    }),
    inspector: Actor.child(Inspector, {
      input: () => ({ tab: 'play', wide: 'page', floats: true }),
      props: ({ state }) => ({ awake: state._tag !== 'Closed' }),
      emits: {
        Located: () => ({ _tag: 'SteppedAside' }),
        Picking: () => ({ _tag: 'SteppedAside' }),
        Acted: () => ({ _tag: 'SteppedAside' }),
        Picked: () => ({ _tag: 'Returned' }),
        Failed: () => ({ _tag: 'Returned' }),
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
      },
    }),
  },
  states: {
    Closed: {
      on: {
        Opened: (_, { model }) => turned('Open', model),
      },
    },
    Open: {
      on: {
        Closed: (_, { model }) => turned('Closed', model),
        SteppedAside: (_, { model }) => turned('Aside', model),
      },
    },
    Aside: {
      on: {
        Opened: (_, { model }) => turned('Open', model),
        Returned: (_, { model }) => turned('Open', model),
        Closed: (_, { model }) => turned('Closed', model),
      },
    },
  },
});

export const OverlayView = View.make(Overlay, (self) => (
  <Body
    {...self}
    isCard={useChild(self.children.inspector, isCard) ?? false}
    link={<LinkView instance={self.children.link} />}
    inspector={<InspectorView instance={self.children.inspector} />}
  />
));
