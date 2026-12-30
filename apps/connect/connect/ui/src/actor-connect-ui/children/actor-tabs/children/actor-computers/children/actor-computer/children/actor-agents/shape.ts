import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddAgent,
  AgentChange,
  AgentSeen,
  ChangeAgent,
  Computer,
  FoldersThere,
  KnownAgents,
  RemoveAgent,
  RestoreAgent,
} from '../../../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../../../shared/index.ts';
import { Went } from '../../../../../../shared/index.ts';

const AgentId = Schema.String.annotate({ examples: ['claude', 'codex'] });

const Why = Schema.String.annotate({
  examples: ['Claude already uses this folder.'],
});

export const AgentsShape = Actor.define('Agents', {
  description:
    'The coding agents on one Computer, and one of them opened, with its account, how much of its plan is left, and how it works. It signs in to them, and adds another',
  requires: [
    ConnectServer,
    ...Replica.requires(
      KnownAgents,
      FoldersThere,
      AddAgent,
      ChangeAgent,
      RemoveAgent,
      RestoreAgent,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    agent: Schema.NullOr(Schema.String),
  },
  model: {
    opened: Schema.Int,
    refused: Schema.NullOr(Why),
    removed: Schema.NullOr(AgentSeen),
  },
  state: {
    Still: {},
    ChoosingHome: { agentId: Schema.NullOr(Schema.String) },
  },
  message: {
    Went,
    AddAsked: Schema.Struct({ kind: AgentSeen.fields.kind }).annotate({
      title: 'Add an agent',
      description:
        'Adds one more agent of a kind, in a new home folder, and opens it to sign in.',
    }),
    Added: { agentId: AgentId },
    SignInAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Sign in',
      description:
        'Starts signing in to an agent. It answers with a link to open, and perhaps a code to type there.',
    }),
    CodeGiven: Schema.Struct({
      agentId: AgentId,
      code: Schema.String.annotate({ examples: ['a-code'] }),
    }).annotate({
      title: 'Give the code',
      description: 'Gives the agent the code the sign-in page showed.',
    }),
    SignInStopped: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Stop signing in',
      description: 'Gives up the sign-in that is under way.',
    }),
    HomeAsked: Schema.Struct({ agentId: Schema.NullOr(AgentId) }).annotate({
      title: 'Choose a home folder',
      description:
        'Looks through this Computer for a folder an agent is signed in with: for an agent, or to add another.',
    }),
    HomeDismissed: {},
    HomeChosen: {
      folder: Schema.String.annotate({ examples: ['/Users/ada/.claude-work'] }),
      kind: AgentSeen.fields.kind,
    },
    AgentChanged: Schema.Struct({
      agentId: AgentId,
      change: AgentChange.annotate({
        examples: [{ model: 'opus' }, { isFirst: true }],
      }),
    }).annotate({
      title: 'Change an agent',
      description:
        'Changes an agent’s name, model or thinking, or uses it first.',
    }),
    CheckAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Check an agent again',
      description: 'Asks the agent again whether it is there and signed in.',
    }),
    RemoveAsked: Schema.Struct({ agentId: AgentId }).annotate({
      title: 'Remove an agent',
      description:
        'Takes the agent off the list. Its folder and its sign-in stay.',
    }),
    UndoAsked: Schema.Struct({}).annotate({
      title: 'Undo',
      description: 'Puts back the agent that was just removed.',
    }),
    Done: {},
    Refused: { why: Why },
    NoticeGone: { notice: Schema.Literals(['refused', 'removed']) },
    NotRemoved: { why: Why },
  },
  emits: { Went },
  data: { agents: KnownAgents.data },
});
