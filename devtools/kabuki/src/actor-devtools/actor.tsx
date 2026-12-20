import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  Outline,
  OutlineView,
  markedOf,
} from './children/actor-outline/index.ts';
import { Remote, RemoteView } from './children/actor-remote/index.ts';
import { World, WorldView, hasWorld } from './children/actor-world/index.ts';
import { keep, toggleOnShortcut } from './effects.ts';
import { DevtoolsShape } from './shape.ts';
import { Body } from './view/index.ts';

const isAwake = ({ model }: InstanceOf<typeof DevtoolsShape>) =>
  model.inline || model.size !== 'min';

export const Devtools = DevtoolsShape.build({
  init: (input) => ({ model: input }),
  on: {
    Sized: ({ size }, { model }) => ({
      model: { size },
      command: keep({ size, tab: model.tab }),
    }),
    Toggled: (_, { model }) => {
      const size = model.size === 'min' ? 'half' : 'min';
      return { model: { size }, command: keep({ size, tab: model.tab }) };
    },
    Switched: ({ tab }, { model }) => ({
      model: { tab },
      command: keep({ size: model.size, tab }),
    }),
    Located: (_, { model }) =>
      model.size === 'full' ? { model: { size: 'half' } } : {},
  },
  workers: {
    shortcut: {
      each: ({ model }) => (model.inline ? [] : ['Ctrl /']),
      run: toggleOnShortcut,
    },
  },
  children: {
    outline: Actor.child(Outline, {
      props: (self) => ({ awake: isAwake(self) }),
      emits: { Located: () => ({ _tag: 'Located' }) },
    }),
    world: Actor.child(World, {
      props: (self) => ({ awake: isAwake(self) }),
    }),
    remote: Actor.child(Remote, {
      props: (self) => ({ awake: isAwake(self) }),
    }),
  },
});

export const DevtoolsView = View.make(Devtools, (self) => (
  <Body
    {...self}
    marked={useChild(self.children.outline, markedOf) ?? null}
    hasWorld={useChild(self.children.world, hasWorld) ?? false}
    onClear={() => self.children.outline.send({ _tag: 'Cleared' })}
    outline={<OutlineView instance={self.children.outline} />}
    world={<WorldView instance={self.children.world} />}
    remote={<RemoteView instance={self.children.remote} />}
  />
));
