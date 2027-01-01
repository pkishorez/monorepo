import { View } from '@kestack/kabuki/react';
import {
  AddFavourite,
  KnownFavourites,
  RemoveFavourite,
} from '../../../../../../../replica/index.ts';
import { ModelPickerShape } from './shape.ts';
import { favouriteNow, firstTab } from './shared/index.ts';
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
    Opened: (_, self) => ({ model: { tab: firstTab(self) } }),
    TabPicked: ({ tab }) => ({ model: { tab } }),
    FavouriteSwitched: ({ isOn }, { props }) => {
      const favourite = favouriteNow(props);
      if (favourite === null) return {};
      const args = { account: props.account.id, favourite };
      return {
        model: { refused: null },
        command: isOn
          ? AddFavourite.run(args, KEPT)
          : RemoveFavourite.run(args, KEPT),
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
