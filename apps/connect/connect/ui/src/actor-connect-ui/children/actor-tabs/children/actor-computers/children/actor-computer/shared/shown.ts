import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputerShape } from '../shape.ts';

interface Shown {
  readonly props: Pick<
    InstanceOf<typeof ComputerShape>['props'],
    'at' | 'computer'
  >;
}

export const isComputerShown = ({ props: { at, computer } }: Shown) =>
  (at._tag === 'Computer' ||
    at._tag === 'Agent' ||
    at._tag === 'Models' ||
    at._tag === 'AppSettings') &&
  at.computerId === computer.computerId;

export const appShown = ({ props }: Shown) =>
  props.at._tag === 'AppSettings' && isComputerShown({ props })
    ? [props.at.app]
    : [];

export const agentShown = ({ props }: Shown) =>
  (props.at._tag === 'Agent' || props.at._tag === 'Models') &&
  isComputerShown({ props })
    ? props.at.agent
    : null;

export const areModelsShown = ({ props }: Shown) =>
  props.at._tag === 'Models' && isComputerShown({ props });
