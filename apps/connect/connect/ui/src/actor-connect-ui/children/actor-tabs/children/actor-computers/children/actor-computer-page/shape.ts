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
} from '../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Went } from '../../../../shared/index.ts';

const AgentId = Schema.String.annotate({ examples: ['claude', 'codex'] });

const Why = Schema.String.annotate({
  examples: ['Claude already uses this folder.'],
});

export const ComputerPageShape = Actor.define('ComputerPage', {
  description:
    'One Computer’s own page: the coding agents on it, and one of them opened, with its account, its folder and how it works',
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
    HomeAsked: Schema.Struct({ agentId: Schema.NullOr(AgentId) }).annotate({
      title: 'Choose a home folder',
      description:
        'Looks through this Computer for a folder Claude or Codex is signed in with: for an agent, or to add another.',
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
