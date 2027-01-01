import type { InstanceOf } from '@kestack/kabuki/types';
import { FAVOURITES, models } from '../../../../../shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';
import { computersShown, favouriteCounts } from './favourites.ts';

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
  const [first] = props.agents;
  if (props.isNew && model.tab !== null && first !== undefined)
    return props.agent?.agentId ?? first.agentId;
  return props.agent === null || favouriteCounts(self).length > 0
    ? FAVOURITES
    : props.agent.agentId;
};

const favouriteRows = (self: Self) =>
  favouriteCounts(self).reduce(
    (rows, count) =>
      rows + count * 1.35 + (computersShown(self.props).length > 1 ? 1.1 : 0),
    0,
  );

export const mostRows = (self: Self) =>
  Math.max(
    3,
    favouriteRows(self),
    ...agentsShown(self.props).map(
      (agent) => models(agent).length + (agent.usage === null ? 0 : 1.75),
    ),
  );
