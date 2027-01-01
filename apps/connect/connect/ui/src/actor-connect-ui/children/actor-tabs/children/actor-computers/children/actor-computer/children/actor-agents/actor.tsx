import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  KnownAgents,
  KnownFavourites,
  ProvidersThere,
  RemoveAgent,
  RenameAgent,
} from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import { Models, ModelsView } from './children/actor-models/index.ts';
import { addAgent, askAgent, checkShown, giveKey } from './effects.ts';
import type { Ask } from './effects.ts';
import { AgentsShape } from './shape.ts';
import { agentsHere } from './shared/index.ts';
import { Body } from './view/index.ts';

type Props = Parameters<typeof reachOf>[0] & {
  readonly account: { readonly id: string };
};

const there = (props: Props) => {
  const at = reachOf(props);
  return at === null
    ? null
    : {
        ...at,
        account: props.account.id,
        computer: props.computer.computerId,
      };
};

const ANSWERED = {
  done: () => ({ _tag: 'Done' }) as const,
  failed: ({ message }: { readonly message: string }) =>
    ({ _tag: 'Refused', why: message }) as const,
};

const QUIET = { adding: null, searched: '', asking: null, refused: null };

const asked = (props: Props, ask: Ask) => {
  const at = reachOf(props);
  return at === null ? {} : { model: QUIET, command: askAgent({ at, ask }) };
};

export const Agents = AgentsShape.build({
  init: () => ({ model: { ...QUIET, givingKey: null } }),
  data: {
    agents: KnownAgents.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
    })),
    favourites: KnownFavourites.read(({ props }) => ({
      account: props.account.id,
    })),
    providers: ProvidersThere.read(({ props, model }) => ({
      at: model.adding === 'Another' ? reachOf(props) : null,
    })),
  },
  workers: {
    checkShown: {
      each: ({ props }) =>
        props.agent === null || reachOf(props) === null ? [] : [props.agent],
      run: checkShown,
    },
  },
  on: {
    Went: ({ to }) => ({ model: QUIET, emit: { _tag: 'Went', to } }),
    AddingTurned: ({ to }) => ({ model: { ...QUIET, adding: to } }),
    Searched: ({ text }) => ({ model: { searched: text } }),
    AskingTurned: ({ to }) => ({ model: { ...QUIET, asking: to } }),
    AddAsked: ({ provider }, { props }) => {
      const at = reachOf(props);
      return at === null
        ? {}
        : { model: QUIET, command: addAgent({ at, provider }) };
    },
    Added: ({ agentId }, { props: { computer } }) => ({
      emit: {
        _tag: 'Went',
        to: { _tag: 'Agent', computerId: computer.computerId, agent: agentId },
      },
    }),
    SignInAsked: ({ agentId }, { props }) =>
      asked(props, { _tag: 'SignIn', agentId }),
    CodeGiven: ({ agentId, code }, { props }) =>
      asked(props, { _tag: 'GiveCode', agentId, code }),
    SignInStopped: ({ agentId }, { props }) =>
      asked(props, { _tag: 'StopSignIn', agentId }),
    KeyGiven: ({ agentId, key }, { props }) => {
      const at = reachOf(props);
      return at === null
        ? {}
        : {
            model: { ...QUIET, givingKey: agentId },
            command: giveKey({ at, agentId, key }),
          };
    },
    KeyTaken: () => ({ model: { givingKey: null } }),
    KeyRefused: ({ why }) => ({ model: { givingKey: null, refused: why } }),
    Renamed: ({ agentId, name }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: QUIET,
            command: RenameAgent.run({ ...at, agentId, name }, ANSWERED),
          };
    },
    CheckAsked: ({ agentId }, { props }) =>
      asked(props, { _tag: 'Check', agentId }),
    RemoveAsked: ({ agentId }, { props }) => {
      const at = there(props);
      return at === null
        ? {}
        : {
            model: QUIET,
            command: RemoveAgent.run({ ...at, agentId }, ANSWERED),
            emit: {
              _tag: 'Went',
              to: { _tag: 'Computer', computerId: at.computer },
            },
          };
    },
    InstallAsked: (_, { props }) => asked(props, { _tag: 'InstallClaudeCode' }),
    UpdateAsked: (_, { props }) => asked(props, { _tag: 'UpdateClaudeCode' }),
    Done: () => ({}),
    Refused: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: () => ({ model: { refused: null } }),
  },
  children: {
    models: Actor.child(Models, {
      while: ({ props }) => props.isModelsShown,
      props: (self) => ({
        account: self.props.account,
        connections: self.props.connections,
        computer: self.props.computer,
        agents: agentsHere(self),
        agent: self.props.agent,
      }),
      emits: { Went: ({ to }) => ({ _tag: 'Went', to }) },
    }),
  },
});

export const AgentsView = View.make(Agents, (self) => (
  <Body
    {...self}
    models={
      self.children.models === undefined ? null : (
        <ModelsView instance={self.children.models} />
      )
    }
  />
));
