import type { InstanceOf } from '@kestack/kabuki/types';
import type { FakeModeShape } from '../shape.ts';

type Data = InstanceOf<typeof FakeModeShape>;

export const hasFakes = ({ model }: Data): boolean =>
  (model.fakes ?? []).length > 0;

export const shownToPlay = ({ model }: Data): 'Flows' | 'Scenes' =>
  model.flows.flows.length === 0 ? 'Scenes' : model.shows;

export const canTurn = ({ model }: Data, hasScenes: boolean): boolean =>
  hasScenes && model.flows.flows.length > 0;

export const fakesHeard = ({ model }: Data): boolean => model.fakes !== null;
