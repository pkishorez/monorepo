import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  KnownAgents,
  KnownFavourites,
  MoveFavourite,
  ProvidersThere,
  RemoveAgent,
  RemoveFavourite,
  RenameAgent,
  SaveFavourite,
} from '../../../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../../../shared/index.ts';
import { Went } from '../../../../../../shared/index.ts';

const AgentId = Schema.String.annotate({ examples: ['claude', 'openai'] });

const Why = Schema.String.annotate({
  examples: ['That key was not accepted.'],
});

const Adding = Schema.Literals(['Main', 'Another']);

const Asking = Schema.Literals(['Name', 'Key', 'Code', 'SignOut']);

export const AgentsShape = Actor.define('Agents', {
  description:
    'The accounts the Assistant works with on one Computer, such as Claude or ChatGPT: signing in to one, what is left of its plan, its name, and signing out. It also installs and updates Claude Code there, and opens the page of the models',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(
      KnownAgents,
      KnownFavourites,
      ProvidersThere,
      RenameAgent,
      RemoveAgent,
      SaveFavourite,
      MoveFavourite,
      RemoveFavourite,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    agent: Schema.NullOr(Schema.String),
    isModelsShown: Schema.Boolean,
  },
  model: {
    adding: Schema.NullOr(Adding),
    searched: Schema.String,
    asking: Schema.NullOr(Asking),
    givingKey: Schema.NullOr(AgentId),
    signingIn: Schema.NullOr(AgentId),
    connected: Schema.NullOr(AgentId),
    refused: Schema.NullOr(Why),
  },
  message: {
    Went,
    AddingTurned: Schema.Struct({ to: Schema.NullOr(Adding) }).annotate({
      title: 'Show what can be added',
      description:
        'Shows the accounts most people have, or every other provider that takes a key, or closes both.',
    }),
    Searched: Schema.Struct({
      text: Schema.String.annotate({ examples: ['deep'] }),
    }).annotate({
      title: 'Search providers',
      description: 'Shows only the providers with this in their name.',
    }),
    AddAsked: Schema.Struct({
      provider: Schema.String.annotate({ examples: ['claude', 'openai'] }),
    }).annotate({
      title: 'Add an account',
      description:
        'Adds an account of this provider, and opens its page to sign in to it.',
    }),
    Added: { agentId: AgentId },
    AskingTurned: Schema.Struct({ to: Schema.NullOr(Asking) }).annotate({
      title: 'Ask for something',
      description:
        'Asks for the new name, the key or the code of the account shown, or whether to sign out of it, or closes the question.',
    }),
    SignInAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Sign in',
      description:
        'Starts signing in to an account. It answers with a link to open, and perhaps a code to type there.',
    }),
    CodeGiven: Schema.Struct({
      agentId: AgentId,
      code: Schema.String.annotate({ examples: ['a-code'] }),
    }).annotate({
      title: 'Give the code',
      description: 'Gives the account the code the sign-in page showed.',
    }),
    SignInStopped: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Stop signing in',
      description: 'Gives up the sign-in that is under way.',
    }),
    KeyGiven: Schema.Struct({
      agentId: AgentId,
      key: Schema.String.annotate({ examples: ['a-key'] }),
    }).annotate({
      title: 'Give the key',
      description: 'Signs in to an account with an API key.',
    }),
    KeyTaken: {},
    Connected: { agentId: AgentId },
    KeyRefused: { why: Why },
    Renamed: Schema.Struct({
      agentId: AgentId,
      name: Schema.String.annotate({ examples: ['Claude Work'] }),
    }).annotate({
      title: 'Rename an account',
      description: 'Gives an account another name.',
    }),
    CheckAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Check an account again',
      description: 'Asks again whether the account is signed in.',
    }),
    RemoveAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Sign out',
      description:
        'Signs out of an account for good, and takes it off the list.',
    }),
    InstallAsked: Schema.Struct({}).annotate({
      title: 'Install Claude',
      description: 'Installs Claude Code on this Computer.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update Claude',
      description: 'Updates Claude Code on this Computer to its newest.',
    }),
    Done: {},
    Refused: { why: Why },
    NoticeGone: {},
  },
  emits: { Went },
  data: {
    agents: KnownAgents.data,
    favourites: KnownFavourites.data,
    providers: ProvidersThere.data,
  },
});
