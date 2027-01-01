import type { InstanceOf } from '@kestack/kabuki/types';
import type { Computer } from '../../../../../../../../replica/index.ts';
import {
  favouritesOn,
  favouritesSeen,
  models,
} from '../../../../../shared/index.ts';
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

export const computersShown = ({
  isNew,
  agent,
  computer,
  computers,
}: Pick<Self['props'], 'isNew' | 'agent' | 'computer' | 'computers'>) => {
  if (isNew) return computers;
  return agent === null ? [] : [computer];
};

export const chosenOn = (
  props: Pick<Self['props'], 'agent' | 'settings' | 'computer'>,
  { computerId }: Pick<Computer, 'computerId'>,
) =>
  props.agent === null || props.computer.computerId !== computerId
    ? null
    : { agentId: props.agent.agentId, model: modelChosen(props) };

export const favouriteCounts = (self: Pick<Self, 'data' | 'props'>) =>
  computersShown(self.props)
    .map(({ computerId }) =>
      computerId === self.props.computer.computerId
        ? favouritesShown(self).length
        : (favouritesSeen(self) ?? []).filter(
            (one) => one.computerId === computerId,
          ).length,
    )
    .filter((count) => count > 0);
