import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  BytesToSend,
  Changes,
  KnownApps,
  KnownComputers,
  KnownNews,
} from '../../../replica/index.ts';
import { Address } from '../../../services/address/contract/index.ts';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';
import { Connections, Downloads, Who } from '../../shared/index.ts';
import {
  AssistantPlace,
  OpenedChat,
  Place,
  Sending,
  Started,
  ThingOrNone,
  Went,
  Which,
} from './shared/index.ts';

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

const ChangeId = Schema.String.annotate({ examples: ['a-change'] });

const WhichChange = Schema.Struct({
  changeId: ChangeId,
  name: Schema.String.annotate({ examples: ['Buy milk'] }),
});

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

export const TabsShape = Actor.define('Tabs', {
  description:
    'Where the signed-in User is: on the Computers tab, in the settings, with the Assistant, or on the tab of one of their Apps. The Assistant of every Computer goes on while something else is shown, and is left as it was. An App opened once keeps running behind the others. The address of the page always says where, and Back and Forward go there. It also updates Connect or an App, whichever Update was pressed for',
  requires: [
    Address,
    AppCode,
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      KnownNews,
      Changes,
      BytesToSend,
    ),
  ],
  input: {
    address: Schema.String.annotate({
      examples: ['/', '/assistant', '/apps/todos'],
    }),
  },
  props: {
    account: Who.fields.account,
    accounts: Who.fields.accounts,
    switchingTo: Who.fields.switchingTo,
    accountProblem: Who.fields.problem,
    connections: Connections,
    downloads: Downloads,
    hasMicrophone: Schema.Boolean,
  },
  state: {
    Still: {},
    Updating: { started: Schema.Array(Started) },
  },
  model: {
    at: Place,
    assistant: AssistantPlace,
    justClosed: Schema.NullOr(Schema.String),
    opened: Schema.Array(Schema.String),
    chats: Schema.Array(OpenedChat),
    sending: Schema.NullOr(Sending),
    whyOpen: Schema.NullOr(WhichChange),
    notUpdated: Schema.NullOr(Schema.Struct({ which: Which, why: Why })),
  },
  message: {
    Went,
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Reload',
      description: 'Asks Cloud again for the Computers and the Apps.',
    }),
    UpdateAsked: Schema.Struct({ which: Which }).annotate({
      title: 'Update',
      description:
        'Moves Connect and every App with it, or one App alone, to its newest on every Computer.',
    }),
    Updated: { which: Which },
    NotUpdated: { which: Which, why: Why },
    ThingShown: Schema.Struct({ app: AppId, thing: ThingOrNone }),
    JustClosedLeft: {},
    ChatGone: { chatId: Schema.String.annotate({ examples: ['a-chat'] }) },
    Sending,
    Settled: { promptId: Schema.String.annotate({ examples: ['first'] }) },
    AppGone: { app: AppId },
    WhyOpened: WhichChange.annotate({
      title: 'See why',
      description: 'Says why a change was refused, and what was tried.',
    }),
    WhyClosed: {},
    TryAgainAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Sends the refused change that is shown, once more.',
    }),
    DiscardAsked: Schema.Struct({}).annotate({
      title: 'Discard',
      description: 'Lets go of the refused change that is shown.',
    }),
    RefusalGone: { changeId: ChangeId },
  },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    news: KnownNews.data,
    changes: Changes.data,
  },
});
