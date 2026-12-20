import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  Inside,
  InsideView,
  insideHeard,
  markedOf,
} from './children/actor-inside/index.ts';
import { Remote, RemoteView } from './children/actor-remote/index.ts';
import {
  Scenes,
  ScenesView,
  hasScenes,
  scenesHeard,
} from './children/actor-scenes/index.ts';
import {
  World,
  WorldView,
  fakesHeard,
  hasFakes,
} from './children/actor-world/index.ts';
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
    scenes: Actor.child(Scenes, {
      props: (self) => ({ awake: isAwake(self) }),
    }),
    world: Actor.child(World, {
      props: (self) => ({ awake: isAwake(self) }),
    }),
    inside: Actor.child(Inside, {
      props: (self) => ({ awake: isAwake(self) }),
      emits: { Located: () => ({ _tag: 'Located' }) },
    }),
    remote: Actor.child(Remote, {
      props: (self) => ({ awake: isAwake(self) }),
    }),
  },
});

export const DevtoolsView = View.make(Devtools, (self) => (
  <Body
    {...self}
    marked={useChild(self.children.inside, markedOf) ?? null}
    hasScenes={useChild(self.children.scenes, hasScenes) ?? false}
    hasFakes={useChild(self.children.world, hasFakes) ?? false}
    heard={[
      useChild(self.children.scenes, scenesHeard) ?? false,
      useChild(self.children.world, fakesHeard) ?? false,
      useChild(self.children.inside, insideHeard) ?? false,
    ]}
    onClear={() => self.children.inside.send({ _tag: 'Cleared' })}
    scenes={<ScenesView instance={self.children.scenes} />}
    world={<WorldView instance={self.children.world} />}
    inside={<InsideView instance={self.children.inside} />}
    remote={<RemoteView instance={self.children.remote} />}
  />
));
