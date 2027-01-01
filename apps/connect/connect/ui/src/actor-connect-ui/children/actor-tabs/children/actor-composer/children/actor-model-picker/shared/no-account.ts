import type { InstanceOf } from '@kestack/kabuki/types';
import type { ModelPickerShape } from '../shape.ts';

export const noAccountSaid = ({
  agents,
  computer,
}: Pick<InstanceOf<typeof ModelPickerShape>['props'], 'agents' | 'computer'>) =>
  agents.length === 0
    ? { title: `No account on ${computer.name}`, about: 'Add one on its page.' }
    : {
        title: 'Pick an account',
        about: `The one you picked isn’t on ${computer.name}.`,
      };
