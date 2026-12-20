import { View } from '@kestack/kabuki/react';
import { Hello } from '../../../../../replica/index.ts';
import { ComputerShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Computer = ComputerShape.build({
  init: ({ name }) => ({ model: { name } }),
  data: {
    hello: Hello.read(({ props }) => ({
      address: props.address,
      key: props.key,
    })),
  },
});

export const ComputerView = View.make(Computer, (self) => <Body {...self} />);
