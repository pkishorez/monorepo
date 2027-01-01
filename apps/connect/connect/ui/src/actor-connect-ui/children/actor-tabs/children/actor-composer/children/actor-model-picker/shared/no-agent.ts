import type { InstanceOf } from '@kestack/kabuki/types';
import type { ModelPickerShape } from '../shape.ts';

export const noAgentSaid = ({
  agents,
  computer,
}: Pick<InstanceOf<typeof ModelPickerShape>['props'], 'agents' | 'computer'>) =>
  agents.length === 0
    ? { title: `No agent on ${computer.name}`, about: 'Add one on its page.' }
    : {
        title: 'Pick an agent',
        about: `The one you picked isn’t on ${computer.name}.`,
      };
