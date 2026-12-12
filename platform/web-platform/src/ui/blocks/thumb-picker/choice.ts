import type { ComponentType } from 'react';

/**
 * One thing to choose: its name, its icon, what choosing it does, and the
 * choices inside it.
 *
 * A choice with nothing to do is only a way in to its own.
 */
export type Choice = {
  readonly id: string;
  readonly label: string;
  readonly icon?: ComponentType<{ readonly className?: string }>;
  readonly onSelect?: () => void;
  readonly children?: ReadonlyArray<Choice>;
};
