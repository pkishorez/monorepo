import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '../../../../../../../../../../../../replica/index.ts';
import {
  FAVOURITES,
  favouritesOn,
  favouritesSeen,
  models,
} from '../../../../../../../../../shared/index.ts';
import type { ModelsShape } from '../shape.ts';

type Self = Pick<InstanceOf<typeof ModelsShape>, 'props' | 'data' | 'model'>;

const SEEN_AT_ONCE = 8;

export const favouritesNow = (self: Pick<Self, 'props' | 'data'>) =>
  favouritesOn(self, self.props.computer.computerId, self.props.agents);

export const isLoading = (self: Pick<Self, 'data'>) =>
  favouritesSeen(self) === null;

export const tabNow = (self: Self): string => {
  const { agents, agent } = self.props;
  const wanted = self.model.tab ?? agent;
  const isThere =
    wanted === FAVOURITES || agents.some(({ agentId }) => agentId === wanted);
  if (wanted !== null && isThere) return wanted;
  return favouritesNow(self).length > 0
    ? FAVOURITES
    : (agents[0]?.agentId ?? FAVOURITES);
};

export const openedNow = (self: Self) => {
  const { opened } = self.model;
  return opened === null
    ? null
    : (favouritesNow(self).find(
        ({ agent, model }) =>
          agent.agentId === opened.agentId && model === opened.model,
      ) ?? null);
};

export const modelsShown = (
  { model: { wanted } }: Pick<Self, 'model'>,
  agent: AgentSeen,
) => {
  const all = models(agent);
  const text = wanted.trim().toLowerCase();
  return {
    isSearchable: all.length > SEEN_AT_ONCE,
    found: all.filter(({ name }) => name.toLowerCase().includes(text)),
  };
};
