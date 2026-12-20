import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KnownComputers } from '../../../replica/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { ComputersShape } from './shape.ts';
import { onlineComputers } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  data: { known: KnownComputers.read(() => ({})) },
  children: {
    computer: Actor.child(Computer, {
      each: onlineComputers,
      key: ({ computerId }) => computerId,
      input: ({ row }) => ({ name: row.name }),
      props: ({ row }) => ({ address: row.address, key: row.key }),
    }),
  },
});

export const ComputersView = View.make(Computers, (self) => (
  <Body
    {...self}
    online={Object.fromEntries(
      self.children.computer.map((one) => [
        one.key,
        <ComputerView key={one.key} instance={one} />,
      ]),
    )}
  />
));
