import type { InstanceOf } from '@kestack/kabuki/types';
import { isClaude } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { keepRow, refusedFor, settled, toKeep } from '../../shared/index.ts';
import {
  check,
  keep,
  keepClaudeCodeUpdated,
  operations,
  readUsage,
  recover,
  signIn,
  signOut,
  workOnClaudeCode,
} from './effects.ts';
import { AgentsShape } from './shape.ts';
import type { Agent } from './shape.ts';
import {
  checkKey,
  isWorking,
  liveAgents,
  put,
  toCheck,
  toRead,
  toSignIn,
  samePlace,
  without,
} from './shared/index.ts';

const JUST_CHANGED = 'This account just changed. Try again.';

type Model = InstanceOf<typeof AgentsShape>['model'];

const askedAgain = (
  { checks }: Pick<Model, 'checks'>,
  agentId: string,
  known = checks[agentId]?.status ?? null,
) => ({
  ...checks,
  [agentId]: {
    status: known,
    answered: checks[agentId]?.answered ?? 0,
    asked: (checks[agentId]?.asked ?? 0) + 1,
  },
});

const claudesAskedAgain = (model: Model) =>
  liveAgents(model)
    .filter(isClaude)
    .reduce(
      (checks, { agentId }) => askedAgain({ checks }, agentId),
      model.checks,
    );

const kept = (model: Model, agent: Agent) => ({
  ...keepRow(
    model,
    agent.agentId,
    model.agents.find(({ agentId }) => agentId === agent.agentId) ?? null,
  ),
  agents: put(model.agents, agent),
});

export const Agents = AgentsShape.build({
  init: () => ({
    model: {
      agents: [],
      checks: {},
      usages: {},
      signIns: {},
      claudeCode: null,
      keeping: {},
      refused: {},
      turn: 0,
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  states: {
    Recovering: {
      on: {
        Recovered: ({ agents }, { model }) => ({
          model: {
            agents,
            checks: agents.reduce(
              (checks, { agentId }) => askedAgain({ checks }, agentId),
              model.checks,
            ),
          },
          state: { _tag: 'Ready' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Ready: {
      on: {
        AddAsked: ({ agent }, { model }) => {
          const { agentId } = agent;
          if (model.agents.some((one) => one.agentId === agentId)) return {};
          return model.agents.some((one) => samePlace(one, agent))
            ? { model: { refused: refusedFor(model, agentId, JUST_CHANGED) } }
            : {
                model: {
                  ...kept(model, agent),
                  checks: askedAgain(model, agentId),
                },
              };
        },
        RenameAsked: ({ agentId, name }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          return agent === undefined
            ? {}
            : { model: kept(model, { ...agent, name }) };
        },
        CheckAsked: ({ agentId }, { model }) =>
          model.checks[agentId] === undefined
            ? {}
            : { model: { checks: askedAgain(model, agentId) } },
        RemoveAsked: ({ agentId, at }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          return agent === undefined
            ? {}
            : {
                model: {
                  ...kept(model, { ...agent, removedAt: at }),
                  signIns: without(model.signIns, agentId),
                },
              };
        },
        RestoreAsked: ({ agentId }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          if (agent === undefined) return {};
          return liveAgents(model).some((one) => samePlace(one, agent))
            ? { model: { refused: refusedFor(model, agentId, JUST_CHANGED) } }
            : {
                model: {
                  ...kept(model, { ...agent, removedAt: null }),
                  checks: askedAgain(model, agentId, null),
                  usages: without(model.usages, agentId),
                },
              };
        },
        Checked: ({ agentId, asked, status }, { model }) => {
          const check = model.checks[agentId];
          return check === undefined || check.asked !== asked
            ? {}
            : {
                model: {
                  checks: {
                    ...model.checks,
                    [agentId]: { asked, answered: asked, status },
                  },
                },
              };
        },
        UsageRead: ({ agentId, asked, usage }, { model }) =>
          model.checks[agentId]?.answered === asked
            ? {
                model: {
                  usages: { ...model.usages, [agentId]: { asked, usage } },
                },
              }
            : {},
        SignInAsked: ({ agentId }, { model }) =>
          model.agents.some(
            (one) => one.agentId === agentId && one.removedAt === null,
          )
            ? {
                model: {
                  turn: model.turn + 1,
                  signIns: {
                    ...model.signIns,
                    [agentId]: {
                      turn: model.turn + 1,
                      step: { _tag: 'Starting' },
                      given: null,
                    },
                  },
                },
              }
            : {},
        SignInShown: ({ agentId, turn, link, code, wantsCode }, { model }) => {
          const signing = model.signIns[agentId];
          return signing?.turn !== turn || signing.step._tag !== 'Starting'
            ? {}
            : {
                model: {
                  signIns: {
                    ...model.signIns,
                    [agentId]: {
                      ...signing,
                      step: { _tag: 'Waiting', link, code, wantsCode },
                    },
                  },
                },
              };
        },
        CodeGiven: ({ agentId, code }, { model }) => {
          const signing = model.signIns[agentId];
          return signing?.step._tag !== 'Waiting' || !signing.step.wantsCode
            ? {}
            : {
                model: {
                  signIns: {
                    ...model.signIns,
                    [agentId]: {
                      ...signing,
                      step: { _tag: 'Checking' },
                      given: code,
                    },
                  },
                },
              };
        },
        SignInStopped: ({ agentId }, { model }) => ({
          model: { signIns: without(model.signIns, agentId) },
        }),
        SignedIn: ({ agentId, turn }, { model }) =>
          model.signIns[agentId]?.turn === turn
            ? {
                model: {
                  signIns: without(model.signIns, agentId),
                  usages: without(model.usages, agentId),
                  checks: askedAgain(model, agentId),
                },
              }
            : {},
        NotSignedIn: ({ agentId, turn, why }, { model }) =>
          model.signIns[agentId]?.turn === turn
            ? {
                model: {
                  signIns: {
                    ...model.signIns,
                    [agentId]: {
                      turn,
                      step: { _tag: 'Failed', why },
                      given: null,
                    },
                  },
                },
              }
            : {},
        ClaudeCodeAsked: ({ work }, { model }) =>
          isWorking(model.claudeCode)
            ? {}
            : { model: { claudeCode: { _tag: work } } },
        ClaudeCodeReady: (_, { model }) => ({
          model: { claudeCode: null, checks: claudesAskedAgain(model) },
        }),
        ClaudeCodeUpdated: (_, { model }) => ({
          model: { checks: claudesAskedAgain(model) },
        }),
        ClaudeCodeFailed: ({ why }) => ({
          model: { claudeCode: { _tag: 'Failed', why } },
        }),
        Kept: ({ agentId, turn }, { model }) => {
          if (model.keeping[agentId]?.turn !== turn) return {};
          const keeping = settled(model, agentId);
          const agent = model.agents.find((one) => one.agentId === agentId);
          if (agent === undefined || agent.removedAt === null)
            return { model: { keeping } };
          const { provider, home } = agent;
          return { model: { keeping }, command: signOut({ provider, home }) };
        },
        NotKept: ({ agentId, turn, why }, { model }) => {
          const keeping = model.keeping[agentId];
          if (keeping?.turn !== turn) return {};
          return {
            model: {
              keeping: settled(model, agentId),
              refused: refusedFor(model, agentId, why),
              agents:
                keeping.before === null
                  ? model.agents.filter((one) => one.agentId !== agentId)
                  : put(model.agents, keeping.before),
            },
          };
        },
      },
      workers: {
        check: {
          each: ({ model }) =>
            toCheck(model).map((agent) => checkKey(model, agent)),
          run: check,
        },
        usage: {
          each: ({ model }) =>
            toRead(model).map((agent) => checkKey(model, agent)),
          run: readUsage,
        },
        signIn: { each: ({ model }) => toSignIn(model), run: signIn },
        claudeCode: {
          each: ({ model: { claudeCode } }) =>
            isWorking(claudeCode) ? [claudeCode._tag] : [],
          run: workOnClaudeCode,
        },
        keepClaudeCodeUpdated: { run: keepClaudeCodeUpdated },
        keep: {
          each: ({ model }) => toKeep(model),
          run: keep,
        },
      },
    },
  },
});
