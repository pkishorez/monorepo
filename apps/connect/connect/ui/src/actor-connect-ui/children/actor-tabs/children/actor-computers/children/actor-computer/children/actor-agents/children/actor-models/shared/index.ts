import type { InstanceOf } from '@kestack/kabuki/types';
import {
  favouritesOn,
  favouritesSeen,
  models,
} from '../../../../../../../../../shared/index.ts';
import type { ModelsShape } from '../shape.ts';

type Self = Pick<InstanceOf<typeof ModelsShape>, 'props' | 'data' | 'model'>;

const SHOWN_AT_FIRST = 5;

export const favouritesNow = (self: Pick<Self, 'props' | 'data'>) =>
  favouritesOn(self, self.props.computer.computerId, self.props.agents);

export const isLoading = (self: Pick<Self, 'data'>) =>
  favouritesSeen(self) === null;

export const tabNow = (self: Self) =>
  self.model.tab ??
  (self.props.agent === null && favouritesNow(self).length > 0
    ? 'Favourites'
    : 'All');

export const openedNow = (self: Self) => {
  const { opened } = self.model;
  return opened === null
    ? null
    : (favouritesNow(self).find(
        ({ agent, model }) =>
          agent.agentId === opened.agentId && model === opened.model,
      ) ?? null);
};

export const modelsShown = ({
  props: { agents, agent: first },
  model: { wanted, unfolded },
}: Pick<Self, 'props' | 'model'>) => {
  const text = wanted.trim().toLowerCase();
  const inOrder = [
    ...agents.filter(({ agentId }) => agentId === first),
    ...agents.filter(({ agentId }) => agentId !== first),
  ];
  return inOrder.flatMap((agent) => {
    const all = models(agent).filter(({ name }) =>
      name.toLowerCase().includes(text),
    );
    if (all.length === 0) return [];
    const isWhole =
      text !== '' ||
      all.length <= SHOWN_AT_FIRST + 1 ||
      unfolded.includes(agent.agentId);
    const shown = isWhole ? all : all.slice(0, SHOWN_AT_FIRST);
    return [
      { agent, count: all.length, shown, more: all.length - shown.length },
    ];
  });
};
