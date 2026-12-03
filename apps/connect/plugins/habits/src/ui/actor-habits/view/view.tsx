import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  failureOf,
  type HabitsShape,
  openIdOf,
  readyOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof HabitsShape> & {
  readonly list: ReactNode;
  readonly habit: ReactNode;
};

export function Body(self: BodyProps) {
  const failure = failureOf(self);
  if (!readyOf(self))
    return (
      <div className="grid h-full place-items-center">
        {failure === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{failure}</p>
        )}
      </div>
    );
  return openIdOf(self) === null ? self.list : self.habit;
}
