import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AgentSeen,
  ChatSettings,
  Computer,
  KnownFavourites,
  MoveFavourite,
  RemoveFavourite,
  SaveFavourite,
} from '../../../../../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../../../../../services/cloud-ui/contract/index.ts';
import {
  Account,
  Connections,
} from '../../../../../../../../../../shared/index.ts';
import { Went } from '../../../../../../../../shared/index.ts';

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

const AgentId = Schema.String.annotate({ examples: ['claude', 'openai'] });

const Which = {
  agentId: AgentId,
  model: Schema.String.annotate({ examples: ['opus', 'sonnet'] }),
};

const Tab = Schema.Literals(['Favourites', 'All']);

export const ModelsShape = Actor.define('Models', {
  description:
    'The models of every account on one Computer: all of them, to star the ones the User keeps as Favourites, and the Favourites in their order, where the first one starts every new chat',
  requires: [
    Cloud,
    CloudUi,
    ...Replica.requires(
      KnownFavourites,
      SaveFavourite,
      MoveFavourite,
      RemoveFavourite,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    agents: Schema.Array(AgentSeen),
    agent: Schema.NullOr(Schema.String),
  },
  model: {
    tab: Schema.NullOr(Tab),
    wanted: Schema.String,
    unfolded: Schema.Array(AgentId),
    opened: Schema.NullOr(Schema.Struct(Which)),
    refused: Schema.NullOr(Why),
  },
  message: {
    Went,
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      title: 'Show another tab',
      description: 'Shows the Favourites, or every model.',
    }),
    Searched: Schema.Struct({
      text: Schema.String.annotate({ examples: ['', 'opus'] }),
    }).annotate({
      title: 'Search the models',
      description: 'Shows only the models with this in their name.',
    }),
    Unfolded: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Show all of an account',
      description: 'Shows every model of an account, not only the first ones.',
    }),
    FavouriteSwitched: Schema.Struct({
      ...Which,
      isOn: Schema.Boolean,
    }).annotate({
      title: 'Keep in Favourites',
      description: 'Keeps a model as a Favourite, or takes it out.',
    }),
    FavouriteOpened: Schema.Struct(Which).annotate({
      title: 'Open a Favourite',
      description: 'Shows how a Favourite thinks, to change it.',
    }),
    FavouriteClosed: Schema.Struct({}).annotate({
      title: 'Done',
      description: 'Closes the Favourite. What was chosen stays.',
    }),
    FavouriteChanged: Schema.Struct({
      ...Which,
      settings: ChatSettings,
    }).annotate({
      title: 'Change a Favourite',
      description: 'Changes the thinking and speed a Favourite starts with.',
    }),
    FavouriteMovedFirst: Schema.Struct(Which).annotate({
      title: 'Start new chats with it',
      description: 'Makes a Favourite the first one, which starts new chats.',
    }),
    Kept: {},
    NotKept: { why: Why },
    NoticeGone: {},
  },
  emits: { Went },
  data: { favourites: KnownFavourites.data },
});
