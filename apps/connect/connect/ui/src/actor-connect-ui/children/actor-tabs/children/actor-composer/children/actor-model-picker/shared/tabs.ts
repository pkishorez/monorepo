import type { InstanceOf } from '@kestack/kabuki/types';
import type { ModelPickerShape } from '../shape.ts';
import { isFavourite } from './favourites.ts';

type Self = Pick<
  InstanceOf<typeof ModelPickerShape>,
  'props' | 'data' | 'model'
>;

export const FAVOURITES = 'favourites';

export const agentsShown = ({
  isNew,
  agent,
  agents,
}: Pick<Self['props'], 'isNew' | 'agent' | 'agents'>) =>
  isNew || agent === null ? agents : [agent];

export const firstTab = (self: Omit<Self, 'model'>): string => {
  const { agent } = self.props;
  return agent === null || isFavourite(self) ? FAVOURITES : agent.agentId;
};

export const tabNow = (self: Self): string => {
  const { agent } = self.props;
  const tab = self.model.tab ?? firstTab(self);
  const isThere =
    tab === FAVOURITES ||
    agentsShown(self.props).some(({ agentId }) => agentId === tab);
  return isThere ? tab : (agent?.agentId ?? FAVOURITES);
};
