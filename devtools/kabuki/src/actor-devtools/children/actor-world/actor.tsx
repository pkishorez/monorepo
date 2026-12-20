import { View } from '@kestack/kabuki/react';
import { control, hearFakes } from './effects.ts';
import { WorldShape } from './shape.ts';
import { Body } from './view/index.ts';

export const World = WorldShape.build({
  init: () => ({
    model: { fakes: null, open: [], at: null, problem: null },
  }),
  on: {
    Heard: ({ fakes }, { model }) =>
      fakes.length === 0 && (model.fakes ?? []).length > 0
        ? {}
        : { model: { fakes } },
    Unfolded: ({ fake }, { model }) => ({
      model: {
        open: model.open.includes(fake)
          ? model.open.filter((each) => each !== fake)
          : [...model.open, fake],
      },
    }),
    Ran: (asked) => ({
      model: { at: asked.fake, problem: null },
      command: control({
        fake: asked.fake,
        control: asked.control,
        payload: asked.payload,
      }),
    }),
    Refused: ({ problem }) => ({ model: { problem } }),
  },
  workers: {
    fakes: { while: ({ props }) => props.awake, run: hearFakes },
  },
});

export const WorldView = View.make(World, (self) => <Body {...self} />);
