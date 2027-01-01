import { View } from '@kestack/kabuki/react';
import {
  KnownFavourites,
  RemoveFavourite,
  SaveFavourite,
} from '../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../shared/index.ts';
import { favouriteFor } from '../../../../shared/index.ts';
import { askWhatIsLeft } from './effects.ts';
import { ModelPickerShape } from './shape.ts';
import { agentsShown, tabNow } from './shared/index.ts';
import { Body } from './view/index.ts';

const KEPT = {
  done: () => ({ _tag: 'Kept' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotKept', why: message }) as const,
};

export const ModelPicker = ModelPickerShape.build({
  init: () => ({ model: { tab: null, refused: null } }),
  workers: {
    opened: {
      while: ({ props }) => props.isOpen,
      run: ({ send }) => send({ _tag: 'Opened' }),
    },
    askWhatIsLeft: {
      each: ({ props }) =>
        props.isOpen && reachOf(props) !== null
          ? agentsShown(props).map(({ agentId }) => agentId)
          : [],
      run: askWhatIsLeft,
    },
  },
  data: {
    favourites: KnownFavourites.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    SetupPicked: ({ computerId, agentId, settings }) => ({
      emit: { _tag: 'Picked', computerId, agentId, settings },
    }),
    Opened: () => ({ model: { tab: null } }),
    TabPicked: ({ tab }) => ({ model: { tab } }),
    FavouriteSwitched: ({ agentId, model, isOn }, self) => {
      const { account, computer, agents } = self.props;
      const { computerId } = computer;
      const agent = agents.find((one) => one.agentId === agentId);
      if (agent === undefined) return {};
      return {
        model: { tab: tabNow(self), refused: null },
        command: isOn
          ? SaveFavourite.run(
              {
                account: account.id,
                favourite: favouriteFor(computerId, agent, model),
              },
              KEPT,
            )
          : RemoveFavourite.run(
              { account: account.id, computerId, agentId, model },
              KEPT,
            ),
      };
    },
    Closed: () => ({ emit: { _tag: 'Closed' } }),
    Kept: () => ({}),
    NotKept: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: () => ({ model: { refused: null } }),
  },
});

export const ModelPickerView = View.make(ModelPicker, (self) => (
  <Body {...self} />
));
