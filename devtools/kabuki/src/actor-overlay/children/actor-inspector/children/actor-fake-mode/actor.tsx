import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Fakes, FakesView } from './children/actor-fakes/index.ts';
import { Play, PlayView } from './children/actor-play/index.ts';
import { hearFakes } from './effects.ts';
import { FakeModeShape } from './shape.ts';
import { Body } from './view/index.ts';

export const FakeMode = FakeModeShape.build({
  init: () => ({ model: { fakes: null } }),
  on: {
    Heard: ({ fakes }, { model }) =>
      fakes.length === 0
        ? { model: { fakes: model.fakes ?? [] } }
        : {
            model: { fakes },
            ...((model.fakes ?? []).length === 0
              ? { emit: { _tag: 'Found' as const } }
              : {}),
          },
    Widened: () => ({ emit: { _tag: 'Widened' } }),
    Acted: () => ({ emit: { _tag: 'Acted' } }),
    Failed: () => ({ emit: { _tag: 'Failed' } }),
    Marked: ({ mark }) => ({ emit: { _tag: 'Marked', mark } }),
    SpeedPicked: ({ speed }) => ({ emit: { _tag: 'SpeedPicked', speed } }),
  },
  workers: {
    fakes: { run: hearFakes },
  },
  children: {
    play: Actor.child(Play, {
      props: ({ props: { isCard, speed } }) => ({ isCard, speed }),
      emits: {
        Widened: () => ({ _tag: 'Widened' }),
        Acted: () => ({ _tag: 'Acted' }),
        Failed: () => ({ _tag: 'Failed' }),
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
        SpeedPicked: ({ speed }) => ({ _tag: 'SpeedPicked', speed }),
      },
    }),
    fakes: Actor.child(Fakes, {
      props: ({ model }) => ({ fakes: model.fakes ?? [] }),
    }),
  },
});

export const FakeModeView = View.make(FakeMode, (self) => (
  <Body
    {...self}
    play={<PlayView instance={self.children.play} />}
    fakes={<FakesView instance={self.children.fakes} />}
  />
));
