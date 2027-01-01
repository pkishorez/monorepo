import type { InstanceOf } from '@kestack/kabuki/types';
import { FAVOURITES, models } from '../../../../../shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';
import { favouritesShown } from './favourites.ts';

type Self = Pick<
  InstanceOf<typeof ModelPickerShape>,
  'props' | 'data' | 'model'
>;

export const agentsShown = ({
  isNew,
  agent,
  agents,
}: Pick<Self['props'], 'isNew' | 'agent' | 'agents'>) =>
  isNew || agent === null ? agents : [agent];

export const tabNow = (self: Self): string => {
  const { model, props } = self;
  const isThere =
    model.tab === FAVOURITES ||
    agentsShown(props).some(({ agentId }) => agentId === model.tab);
  if (isThere && model.tab !== null) return model.tab;
  return props.agent === null || favouritesShown(self).length > 0
    ? FAVOURITES
    : props.agent.agentId;
};

export const mostRows = (self: Self) =>
  Math.max(
    3,
    favouritesShown(self).length * 1.25,
    ...agentsShown(self.props).map(
      (agent) => models(agent).length + (agent.usage === null ? 0 : 1.75),
    ),
  );
