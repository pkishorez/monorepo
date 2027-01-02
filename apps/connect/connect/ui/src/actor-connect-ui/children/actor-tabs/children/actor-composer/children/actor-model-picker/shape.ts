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
import { Account, Connections } from '../../../../../../shared/index.ts';
import { AssistantPlace, Went, YourApp } from '../../../../shared/index.ts';
import { Setup, Without } from '../../shape.ts';

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

const Tab = Schema.String.annotate({ examples: ['favourites', 'claude'] });

export const ModelPickerShape = Actor.define('ModelPicker', {
  description:
    'The drawer to choose which account, model and Computer a message goes to, with the Favourites of every Computer first, and under it which Apps the Assistant may use',
  requires: [
    Cloud,
    CloudUi,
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
    apps: Schema.Array(YourApp),
    without: Without,
    drawer: AssistantPlace.fields.drawer,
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
    AppsOpened: Schema.Struct({}).annotate({
      title: 'Show the Apps',
      description: 'Shows each App, and whether this chat may use it.',
    }),
    AppsClosed: Schema.Struct({}).annotate({
      title: 'Back to the model',
      description: 'Shows the models again.',
    }),
    AppSwitched: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos'] }),
      isOn: Schema.Boolean,
    }).annotate({
      title: 'Switch an App on or off',
      description:
        'Whether the Assistant may use this App in this chat, from the next message on.',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Done',
      description: 'Closes the drawer. What was chosen stays.',
    }),
    Kept: {},
    NotKept: { why: Why },
    NoticeGone: {},
  },
  emits: {
    Went,
    Picked: Setup.fields,
    AppsPicked: { without: Without },
    Shown: { drawer: AssistantPlace.fields.drawer },
  },
  data: { favourites: KnownFavourites.data },
});
