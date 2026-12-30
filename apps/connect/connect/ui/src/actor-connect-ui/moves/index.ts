import { Move } from '@kestack/kabuki/fake';
import {
  CLOUD,
  CLOUD_FROM_COMPUTERS,
  macbook,
  net,
} from '../../fakes/index.ts';
import { moves as computerMoves } from '../children/actor-tabs/children/actor-computers/children/actor-computer/moves/index.ts';
import { ConnectUi } from '../index.ts';

const line = (address: string) => ({ host: address });

const computerLines = [line(macbook.address), line(macbook.launcher)];

const cloudLines = [CLOUD, CLOUD_FROM_COMPUTERS].map((url) =>
  line(new URL(url).hostname),
);

export const moves = [
  Move.for(ConnectUi, (_, world) => {
    const { cut } = net.now(world);
    const isComputerAway = cut.includes(macbook.address);
    const isCloudAway = cut.includes(new URL(CLOUD).hostname);
    return [
      isComputerAway
        ? Move.make(
            `${macbook.name} comes back`,
            computerLines.map((one) => net.do.Restore(one)),
          )
        : Move.make(
            `${macbook.name} goes away`,
            computerLines.map((one) => net.do.Cut(one)),
          ),
      isCloudAway
        ? Move.make(
            'Cloud comes back',
            cloudLines.map((one) => net.do.Restore(one)),
          )
        : Move.make(
            'Cloud can’t be reached',
            cloudLines.map((one) => net.do.Cut(one)),
          ),
    ];
  }),
  ...computerMoves,
];
