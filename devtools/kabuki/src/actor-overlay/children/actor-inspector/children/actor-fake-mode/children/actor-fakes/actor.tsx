import { View } from '@kestack/kabuki/react';
import { control } from './effects.ts';
import { FakesShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Fakes = FakesShape.build({
  init: () => ({ model: { open: [], refusal: null } }),
  on: {
    Unfolded: ({ fake }, { model }) => ({
      model: {
        open: model.open.includes(fake)
          ? model.open.filter((each) => each !== fake)
          : [...model.open, fake],
      },
    }),
    Ran: ({ fake, control: name, payload }) => ({
      model: { refusal: null },
      command: control({ fake, control: name, payload }),
    }),
    NotRun: ({ refusal }) => ({ model: { refusal } }),
  },
});

export const FakesView = View.make(Fakes, (self) => <Body {...self} />);
