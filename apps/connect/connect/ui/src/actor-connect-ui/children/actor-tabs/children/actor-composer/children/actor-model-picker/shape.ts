import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AgentSeen,
  ChatSettings,
  Computer,
  KnownFavourites,
  RemoveFavourite,
  SaveFavourite,
} from '../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Went } from '../../../../shared/index.ts';
import { Setup } from '../../shape.ts';

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

const Tab = Schema.String.annotate({ examples: ['favourites', 'claude'] });

export const ModelPickerShape = Actor.define('ModelPicker', {
  description:
    'The drawer to choose which account, model and Computer a message goes to, with the models the User keeps as Favourites first',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(KnownFavourites, SaveFavourite, RemoveFavourite),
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
      title: 'Choose a model',
      description:
        'What is sent next goes to this account, with this model, thinking and speed.',
    }),
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      title: 'Show another tab',
      description:
        'Shows the Favourites, or the models of one account by its id.',
    }),
    Opened: {},
    FavouriteSwitched: Schema.Struct({
      agentId: Schema.String.annotate({ examples: ['claude'] }),
      model: Schema.String.annotate({ examples: ['opus'] }),
      isOn: Schema.Boolean,
    }).annotate({
      title: 'Keep in Favourites',
      description:
        'Keeps a model as a Favourite on all devices, or takes it out.',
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
