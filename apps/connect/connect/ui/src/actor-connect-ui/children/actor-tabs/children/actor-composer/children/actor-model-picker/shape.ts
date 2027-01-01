import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddFavourite,
  AgentSeen,
  ChatSettings,
  Computer,
  KnownFavourites,
  RemoveFavourite,
} from '../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Went } from '../../../../shared/index.ts';
import { Setup } from '../../shape.ts';

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

const Tab = Schema.String.annotate({ examples: ['favourites', 'claude'] });

export const ModelPickerShape = Actor.define('ModelPicker', {
  description:
    'The drawer to choose which agent, model and Computer a message goes to, with the setups the User keeps as favourites',
  requires: [
    Cloud,
    ...Replica.requires(KnownFavourites, AddFavourite, RemoveFavourite),
  ],
  props: {
    account: Account,
    connections: Connections,
    computers: Schema.Array(Computer),
    computer: Computer,
    agents: Schema.Array(AgentSeen),
    agent: Schema.NullOr(AgentSeen),
    settings: Schema.NullOr(ChatSettings),
    isNew: Schema.Boolean,
    isOpen: Schema.Boolean,
  },
  model: { tab: Schema.NullOr(Tab), refused: Schema.NullOr(Why) },
  message: {
    Went,
    SetupPicked: Setup.annotate({
      title: 'Choose a setup',
      description:
        'What is sent next goes to this agent, with this model, thinking and the rest.',
    }),
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      title: 'Show another tab',
      description:
        'Shows the favourites, or the models of one agent by its id.',
    }),
    Opened: {},
    FavouriteSwitched: Schema.Struct({ isOn: Schema.Boolean }).annotate({
      title: 'Keep in Favourites',
      description:
        'Keeps what is chosen now as a favourite on all devices, or takes it out.',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Done',
      description: 'Closes the drawer. What was chosen stays.',
    }),
    Kept: {},
    NotKept: { why: Why },
    NoticeGone: {},
  },
  emits: { Went, Picked: Setup.fields, Closed: {} },
  data: { favourites: KnownFavourites.data },
});
