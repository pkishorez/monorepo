import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { AppCatalog, KnownComputers } from '../../../replica/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { ComputersShape } from './shape.ts';
import { appNames, onlineComputers } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Computers = ComputersShape.build({
  data: {
    known: KnownComputers.read(() => ({})),
    catalog: AppCatalog.read(() => ({})),
  },
  children: {
    computer: Actor.child(Computer, {
      each: onlineComputers,
      key: ({ computerId }) => computerId,
      input: ({ row }) => ({ name: row.name }),
      props: ({ row, data }) => ({
        address: row.address,
        key: row.key,
        names: appNames({ data }),
      }),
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
