import { View } from '@kestack/kabuki/react';
import {
  KnownFavourites,
  MoveFavourite,
  RemoveFavourite,
  SaveFavourite,
} from '../../../../../../../../../../../replica/index.ts';
import { favouriteFor } from '../../../../../../../../shared/index.ts';
import { ModelsShape } from './shape.ts';
import { tabNow } from './shared/index.ts';
import { Body } from './view/index.ts';

const FIRST = 0;

const KEPT = {
  done: () => ({ _tag: 'Kept' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'NotKept', why: message }) as const,
};

export const Models = ModelsShape.build({
  init: () => ({
    model: { tab: null, wanted: '', unfolded: [], opened: null, refused: null },
  }),
  data: {
    favourites: KnownFavourites.read(({ props }) => ({
      account: props.account.id,
    })),
  },
  on: {
    Went: ({ to }) => ({ emit: { _tag: 'Went', to } }),
    TabPicked: ({ tab }) => ({ model: { tab } }),
    Searched: ({ text }) => ({ model: { wanted: text } }),
    Unfolded: ({ agentId }, { model }) => ({
      model: { unfolded: [...model.unfolded, agentId] },
    }),
    FavouriteSwitched: ({ agentId, model, isOn }, self) => {
      const { account, computer, agents } = self.props;
      const { computerId } = computer;
      const agent = agents.find((one) => one.agentId === agentId);
      if (agent === undefined) return {};
      return {
        model: { tab: tabNow(self), opened: null, refused: null },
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
    FavouriteOpened: ({ agentId, model }) => ({
      model: { opened: { agentId, model } },
    }),
    FavouriteClosed: () => ({ model: { opened: null } }),
    FavouriteChanged: ({ agentId, model, settings }, { props }) => {
      const agent = props.agents.find((one) => one.agentId === agentId);
      return agent === undefined
        ? {}
        : {
            model: { refused: null },
            command: SaveFavourite.run(
              {
                account: props.account.id,
                favourite: favouriteFor(
                  props.computer.computerId,
                  agent,
                  model,
                  settings,
                ),
              },
              KEPT,
            ),
          };
    },
    FavouriteMovedFirst: ({ agentId, model }, { props }) => ({
      model: { opened: null, refused: null },
      command: MoveFavourite.run(
        {
          account: props.account.id,
          computerId: props.computer.computerId,
          agentId,
          model,
          to: FIRST,
        },
        KEPT,
      ),
    }),
    Kept: () => ({}),
    NotKept: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: () => ({ model: { refused: null } }),
  },
});

export const ModelsView = View.make(Models, (self) => <Body {...self} />);
