import type { InstanceOf } from '@kestack/kabuki/types';
import { check, keep, operations, recover } from './effects.ts';
import { AgentsShape } from './shape.ts';
import type { Agent } from './shape.ts';
import {
  checkKey,
  keepKey,
  put,
  toCheck,
  whyNotUsable,
} from './shared/index.ts';

const JUST_REMOVED = 'This folder was just removed. Try again.';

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

const kept = (model: Model, agent: Agent) => {
  const { agentId } = agent;
  const before = model.agents.find((one) => one.agentId === agentId) ?? null;
  const { [agentId]: _, ...refused } = model.refused;
  const turn = model.turn + 1;
  const keeping = model.keeping[agentId];
  return {
    turn,
    refused,
    agents: put(model.agents, agent),
    keeping: {
      ...model.keeping,
      [agentId]: {
        turn,
        before: keeping === undefined ? before : keeping.before,
      },
    },
  };
};

const dropped = (model: Model, agentId: string, why: string) => ({
  model: { refused: { ...model.refused, [agentId]: why } },
});

const settled = (model: Model, agentId: string) => {
  const { [agentId]: _, ...keeping } = model.keeping;
  return keeping;
};

export const Agents = AgentsShape.build({
  init: () => ({
    model: { agents: [], checks: {}, keeping: {}, refused: {}, turn: 0 },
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
          const { agentId, home } = agent;
          if (model.agents.some((one) => one.agentId === agentId)) return {};
          const why =
            whyNotUsable(model, { home, except: null }) ??
            (model.agents.some((one) => one.home === home)
              ? JUST_REMOVED
              : null);
          return why === null
            ? {
                model: {
                  ...kept(model, agent),
                  checks: askedAgain(model, agentId),
                },
              }
            : dropped(model, agentId, why);
        },
        ChangeAsked: ({ agentId, change, at }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          if (agent === undefined) return {};
          const { isFirst, ...changes } = change;
          const { home = agent.home } = changes;
          const why = whyNotUsable(model, { home, except: agentId });
          if (why !== null) return dropped(model, agentId, why);
          return {
            model: {
              ...kept(model, {
                ...agent,
                ...changes,
                firstSince: isFirst === true ? at : agent.firstSince,
              }),
              ...(home === agent.home
                ? {}
                : { checks: askedAgain(model, agentId, null) }),
            },
          };
        },
        CheckAsked: ({ agentId }, { model }) =>
          model.checks[agentId] === undefined
            ? {}
            : { model: { checks: askedAgain(model, agentId) } },
        RemoveAsked: ({ agentId, at }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          return agent === undefined
            ? {}
            : { model: kept(model, { ...agent, removedAt: at }) };
        },
        RestoreAsked: ({ agentId }, { model }) => {
          const agent = model.agents.find((one) => one.agentId === agentId);
          if (agent === undefined) return {};
          const why = whyNotUsable(model, {
            home: agent.home,
            except: agentId,
          });
          return why === null
            ? {
                model: {
                  ...kept(model, { ...agent, removedAt: null }),
                  checks: askedAgain(model, agentId),
                },
              }
            : dropped(model, agentId, why);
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
        Kept: ({ agentId, turn }, { model }) =>
          model.keeping[agentId]?.turn === turn
            ? { model: { keeping: settled(model, agentId) } }
            : {},
        NotKept: ({ agentId, turn, why }, { model }) => {
          const keeping = model.keeping[agentId];
          if (keeping?.turn !== turn) return {};
          return {
            model: {
              keeping: settled(model, agentId),
              refused: { ...model.refused, [agentId]: why },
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
        keep: {
          each: ({ model }) =>
            Object.entries(model.keeping).map(([agentId, keeping]) =>
              keepKey(agentId, keeping),
            ),
          run: keep,
        },
      },
    },
  },
});
