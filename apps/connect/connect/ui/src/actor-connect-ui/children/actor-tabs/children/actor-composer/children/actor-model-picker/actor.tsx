import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  KnownFavourites,
  RemoveFavourite,
  SaveFavourite,
} from '../../../../../../../replica/index.ts';
import { favouriteFor } from '../../../../shared/index.ts';
import {
  ComputerFavourites,
  ComputerFavouritesView,
} from './children/actor-computer-favourites/index.ts';
import { ModelPickerShape } from './shape.ts';
import { chosenOn, computersShown, tabNow } from './shared/index.ts';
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
      while: ({ props }) => props.drawer !== null,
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
    AppsOpened: () => ({ emit: { _tag: 'Shown', drawer: 'Apps' } }),
    AppsClosed: () => ({ emit: { _tag: 'Shown', drawer: 'Model' } }),
    AppSwitched: ({ app, isOn }, { props: { without } }) => {
      const others = without.filter((one) => one !== app);
      return {
        emit: {
          _tag: 'AppsPicked',
          without: isOn ? others : [...others, app],
        },
      };
    },
    Closed: () => ({ emit: { _tag: 'Shown', drawer: null } }),
    Kept: () => ({}),
    NotKept: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: () => ({ model: { refused: null } }),
  },
  children: {
    favourites: Actor.child(ComputerFavourites, {
      each: ({ props }) => computersShown(props),
      key: ({ computerId }) => computerId,
      props: ({ props, row }) => ({
        account: props.account,
        connections: props.connections,
        computer: row,
        onlyAgent: props.isNew ? null : (props.agent?.agentId ?? null),
        chosen: chosenOn(props, row),
        isOpen: props.drawer !== null,
        isHere: row.computerId === props.computer.computerId,
        isNamed: computersShown(props).length > 1,
      }),
      emits: {
        Picked: ({ computerId, agentId, settings }) => ({
          _tag: 'SetupPicked',
          computerId,
          agentId,
          settings,
        }),
      },
    }),
  },
});

export const ModelPickerView = View.make(ModelPicker, (self) => (
  <Body
    {...self}
    favourites={self.children.favourites.map((one) => (
      <ComputerFavouritesView key={one.key} instance={one} />
    ))}
  />
));
