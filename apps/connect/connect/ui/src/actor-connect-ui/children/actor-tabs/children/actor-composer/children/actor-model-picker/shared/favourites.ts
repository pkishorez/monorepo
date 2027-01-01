import type { InstanceOf } from '@kestack/kabuki/types';
import { favouritesOn, models } from '../../../../../shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';

type Self = InstanceOf<typeof ModelPickerShape>;

export const modelChosen = ({
  agent,
  settings,
}: Pick<Self['props'], 'agent' | 'settings'>) =>
  agent === null
    ? null
    : (settings?.model ??
      models(agent).find(({ isRecommended }) => isRecommended)?.id ??
      null);

export const favouritesShown = (self: Pick<Self, 'data' | 'props'>) => {
  const { isNew, agent, agents, computer } = self.props;
  return favouritesOn(self, computer.computerId, agents).filter(
    (one) => isNew || one.agent.agentId === agent?.agentId,
  );
};

export const favouriteChosen = (self: Pick<Self, 'data' | 'props'>) =>
  favouritesShown(self).find(
    ({ agent, model }) =>
      agent.agentId === self.props.agent?.agentId &&
      model === modelChosen(self.props),
  )?.key ?? '';
