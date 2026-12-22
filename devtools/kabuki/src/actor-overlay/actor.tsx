import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Inspector, InspectorView } from './children/actor-inspector/index.ts';
import { Link, LinkView } from './children/actor-link/index.ts';
import { keep, toggleOnShortcut } from './effects.ts';
import { OverlayShape } from './shape.ts';
import { widthWithin } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Overlay = OverlayShape.build({
  init: ({ open, ...model }) => ({
    model,
    state: { _tag: open ? 'Open' : 'Closed' },
  }),
  workers: {
    shortcut: { each: ({ model }) => [model.shortcut], run: toggleOnShortcut },
  },
  children: {
    link: Actor.child(Link, {
      props: ({ state }) => ({ awake: state._tag !== 'Closed' }),
    }),
    inspector: Actor.child(Inspector, {
      while: ({ state }) => state._tag !== 'Closed',
      input: ({ model }) => ({ tab: model.tab, wide: 'page' }),
      emits: {
        Switched: ({ tab }) => ({ _tag: 'Switched', tab }),
        Located: () => ({ _tag: 'SteppedAside' }),
        Picking: () => ({ _tag: 'SteppedAside' }),
        Picked: () => ({ _tag: 'Returned' }),
      },
    }),
  },
  states: {
    Closed: {
      on: {
        Opened: (_, { model }) => ({
          state: { _tag: 'Open' },
          command: keep({ open: true, width: model.width, tab: model.tab }),
        }),
        Toggled: (_, { model }) => ({
          state: { _tag: 'Open' },
          command: keep({ open: true, width: model.width, tab: model.tab }),
        }),
      },
    },
    Open: {
      on: {
        Closed: (_, { model }) => ({
          state: { _tag: 'Closed' },
          command: keep({ open: false, width: model.width, tab: model.tab }),
        }),
        Toggled: (_, { model }) => ({
          state: { _tag: 'Closed' },
          command: keep({ open: false, width: model.width, tab: model.tab }),
        }),
        SteppedAside: () => ({ state: { _tag: 'Aside' } }),
        Resized: ({ width }, { model }) => ({
          model: { width: widthWithin(width) },
          command: keep({
            open: true,
            width: widthWithin(width),
            tab: model.tab,
          }),
        }),
        Switched: ({ tab }, { model }) => ({
          model: { tab },
          command: keep({ open: true, width: model.width, tab }),
        }),
      },
    },
    Aside: {
      on: {
        Opened: () => ({ state: { _tag: 'Open' } }),
        Returned: () => ({ state: { _tag: 'Open' } }),
        Resized: ({ width }, { model }) => ({
          model: { width: widthWithin(width) },
          command: keep({
            open: true,
            width: widthWithin(width),
            tab: model.tab,
          }),
        }),
        Switched: ({ tab }, { model }) => ({
          model: { tab },
          command: keep({ open: true, width: model.width, tab }),
        }),
        Closed: (_, { model }) => ({
          state: { _tag: 'Closed' },
          command: keep({ open: false, width: model.width, tab: model.tab }),
        }),
        Toggled: (_, { model }) => ({
          state: { _tag: 'Closed' },
          command: keep({ open: false, width: model.width, tab: model.tab }),
        }),
      },
    },
  },
});

export const OverlayView = View.make(Overlay, (self) => (
  <Body
    {...self}
    link={<LinkView instance={self.children.link} />}
    inspector={
      self.children.inspector && (
        <InspectorView instance={self.children.inspector} />
      )
    }
  />
));
