import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ChangeAgent,
  KnownAgents,
  RemoveAgent,
  RestoreAgent,
} from '../../../../../../../../../replica/index.ts';
import { reachOf } from '../../../../../../../../shared/index.ts';
import {
  ChooseHome,
  ChooseHomeView,
} from './children/actor-choose-home/index.ts';
import { addAgent, addNewAgent, askAgent, checkShown } from './effects.ts';
import { AgentsShape } from './shape.ts';
import { agentAt, agentsSeen, nameFor } from './shared/index.ts';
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

const NOTHING_SAID = { refused: null, removed: null };

const changed = (
  props: Props,
  agentId: string,
  change: Parameters<typeof ChangeAgent.run>[0]['change'],
) => {
  const at = there(props);
  return at === null
    ? {}
    : {
        model: NOTHING_SAID,
        command: ChangeAgent.run({ ...at, agentId, change }, ANSWERED),
      };
};

const asked = (props: Props, ask: Parameters<typeof askAgent>[0]['ask']) => {
  const at = reachOf(props);
  return at === null
    ? {}
    : { model: NOTHING_SAID, command: askAgent({ at, ask }) };
};

export const Agents = AgentsShape.build({
  init: () => ({
    model: { opened: 0, ...NOTHING_SAID },
    state: { _tag: 'Still' },
  }),
  data: {
    agents: KnownAgents.read(({ props }) => ({
      account: props.account.id,
      computer: props.computer.computerId,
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
    Went: ({ to }) => ({ model: NOTHING_SAID, emit: { _tag: 'Went', to } }),
    AgentChanged: ({ agentId, change }, { props }) =>
      changed(props, agentId, change),
    AddAsked: ({ kind }, { props }) => {
      const at = reachOf(props);
      return at === null
        ? {}
        : { model: NOTHING_SAID, command: addNewAgent({ ...at, kind }) };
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
    CheckAsked: ({ agentId }, { props }) =>
      asked(props, { _tag: 'Check', agentId }),
    RemoveAsked: ({ agentId }, self) => {
      const at = there(self.props);
      const removed = agentAt(self, agentId);
      return at === null || removed === null
        ? {}
        : {
            model: { refused: null, removed },
            command: RemoveAgent.run(
              { ...at, agentId },
              {
                ...ANSWERED,
                failed: ({ message }) => ({ _tag: 'NotRemoved', why: message }),
              },
            ),
            emit: {
              _tag: 'Went',
              to: { _tag: 'Computer', computerId: at.computer },
            },
          };
    },
    UndoAsked: (_, { props, model: { removed } }) => {
      const at = there(props);
      return at === null || removed === null
        ? {}
        : {
            model: NOTHING_SAID,
            command: RestoreAgent.run({ ...at, agent: removed }, ANSWERED),
          };
    },
    Done: () => ({}),
    Refused: ({ why }) => ({ model: { refused: why } }),
    NoticeGone: ({ notice }) => ({ model: { [notice]: null } }),
    NotRemoved: ({ why }) => ({ model: { refused: why, removed: null } }),
  },
  states: {
    Still: {
      on: {
        HomeAsked: ({ agentId }, { model }) => ({
          model: { opened: model.opened + 1 },
          state: { _tag: 'ChoosingHome', agentId },
        }),
      },
    },
    ChoosingHome: {
      on: {
        HomeDismissed: () => ({ state: { _tag: 'Still' } }),
        HomeChosen: ({ folder, kind }, { state: { agentId }, props }) => {
          const at = there(props);
          if (at === null) return { state: { _tag: 'Still' } };
          return agentId === null
            ? {
                model: NOTHING_SAID,
                state: { _tag: 'Still' },
                command: addAgent({
                  ...at,
                  kind,
                  name: nameFor(folder, kind),
                  home: folder,
                }),
              }
            : {
                ...changed(props, agentId, { home: folder }),
                state: { _tag: 'Still' },
              };
        },
      },
    },
  },
  children: {
    chooseHome: Actor.child(ChooseHome, {
      each: ({ model }) => (model.opened === 0 ? [] : [`${model.opened}`]),
      props: (self) => ({
        computer: self.props.computer.name,
        reach: reachOf(self.props),
        taken: (agentsSeen(self)?.agents ?? []).map(({ home }) => home),
        kind:
          self.state._tag === 'ChoosingHome' && self.state.agentId !== null
            ? (agentAt(self, self.state.agentId)?.kind ?? null)
            : null,
      }),
      emits: {
        Chosen: ({ folder, kind }) => ({ _tag: 'HomeChosen', folder, kind }),
      },
    }),
  },
});

export const AgentsView = View.make(Agents, (self) => (
  <Body
    {...self}
    chooseHome={self.children.chooseHome.map((one) => (
      <ChooseHomeView key={one.key} instance={one} />
    ))}
  />
));
