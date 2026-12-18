import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  Outline,
  OutlineView,
  markedOf,
} from './children/actor-outline/index.ts';
import { Remote, RemoteView } from './children/actor-remote/index.ts';
import { World, WorldView, hasWorld } from './children/actor-world/index.ts';
import { DevtoolsShape, init, updates, workers } from './logic/index.ts';
import { isAwake } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Devtools = DevtoolsShape.build({
  init,
  on: updates,
  workers,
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
