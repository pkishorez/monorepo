import type { InstanceOf } from '@kestack/kabuki/types';
import {
  agentsSeen,
  favouritesOn,
  favouritesSeen,
} from '../../../../../../../shared/index.ts';
import type { ComputerFavouritesShape } from '../shape.ts';

type Self = Pick<InstanceOf<typeof ComputerFavouritesShape>, 'props' | 'data'>;

const agentsHere = (self: Self) => {
  const { onlyAgent } = self.props;
  return (agentsSeen(self) ?? []).filter(
    ({ agentId }) => onlyAgent === null || agentId === onlyAgent,
  );
};

export const favouritesHere = (self: Self) =>
  favouritesOn(self, self.props.computer.computerId, agentsHere(self));

export const chosenHere = (self: Self) => {
  const { chosen } = self.props;
  return (
    favouritesHere(self).find(
      ({ agent, model }) =>
        agent.agentId === chosen?.agentId && model === chosen.model,
    )?.key ?? ''
  );
};

export const agentsToAsk = (self: Self) => {
  const ids = self.props.isHere
    ? agentsHere(self).map(({ agentId }) => agentId)
    : favouritesHere(self).map(({ agent }) => agent.agentId);
  return [...new Set(ids)];
};

export const isWaiting = (self: Self) =>
  agentsSeen(self) === null &&
  (favouritesSeen(self) ?? []).some(
    ({ computerId }) => computerId === self.props.computer.computerId,
  );
