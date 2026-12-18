import type { InstanceOf } from '@kestack/kabuki/types';
import type { DevtoolsShape } from './shape.ts';

export const isAwake = ({ model }: InstanceOf<typeof DevtoolsShape>) =>
  model.inline || model.size !== 'min';
