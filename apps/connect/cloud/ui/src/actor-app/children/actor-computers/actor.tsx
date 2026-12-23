import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ChangeComputer,
  KnownComputers,
  KnownReleases,
} from '../../../replica/index.ts';
import { Computer, ComputerView } from './children/actor-computer/index.ts';
import { ComputersShape } from './shape.ts';
import { appNames, onlineComputers, reachesTo } from './shared/index.ts';
import { Body } from './view/index.ts';

const said = {
  done: () => ({ _tag: 'ChangeKept' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'ChangeRefused', why: message }) as const,
};

export const Computers = ComputersShape.build({
  init: () => ({ model: { refused: null } }),
  on: {
    StopAsked: ({ computerId }, seen) => ({
      model: { refused: null },
      command: ChangeComputer.run(
        { computerId, to: 'Stopped', tell: reachesTo(seen, computerId) },
        said,
      ),
    }),
    StartAsked: ({ computerId }) => ({
      model: { refused: null },
      command: ChangeComputer.run(
        { computerId, to: 'Running', tell: [] },
        said,
      ),
    }),
    RemoveAsked: ({ computerId }) => ({
      model: { refused: null },
      command: ChangeComputer.run(
        { computerId, to: 'Removed', tell: [] },
        said,
      ),
    }),
    ChangeKept: () => ({}),
    ChangeRefused: ({ why }) => ({ model: { refused: why } }),
  },
  data: {
    known: KnownComputers.read(() => ({})),
    releases: KnownReleases.read(() => ({})),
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
