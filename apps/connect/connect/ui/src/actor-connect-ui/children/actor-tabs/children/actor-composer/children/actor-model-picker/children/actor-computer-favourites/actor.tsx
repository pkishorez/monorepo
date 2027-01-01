import { View } from '@kestack/kabuki/react';
import {
  KnownAgents,
  KnownFavourites,
} from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import { askWhatIsLeft } from './effects.ts';
import { ComputerFavouritesShape } from './shape.ts';
import { agentsToAsk } from './shared/index.ts';
import { Body } from './view/index.ts';

export const ComputerFavourites = ComputerFavouritesShape.build({
  data: {
    agents: KnownAgents.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    favourites: KnownFavourites.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  workers: {
    askWhatIsLeft: {
      each: (self) =>
        self.props.isOpen && reachOf(self.props) !== null
          ? agentsToAsk(self)
          : [],
      run: askWhatIsLeft,
    },
  },
  on: {
    SetupPicked: ({ computerId, agentId, settings }) => ({
      emit: { _tag: 'Picked', computerId, agentId, settings },
    }),
  },
});

export const ComputerFavouritesView = View.make(ComputerFavourites, (self) => (
  <Body {...self} />
));
