import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  failedOf,
  type NotesShape,
  notesOf,
  openIdOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NotesShape> & {
  readonly list: ReactNode;
  readonly editors: ReactNode;
};

export function Body(self: BodyProps) {
  if (notesOf(self) === null) {
    const failed = failedOf(self);
    return (
      <div className="grid h-full place-items-center">
        {failed === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{failed}</p>
        )}
      </div>
    );
  }
  return openIdOf(self) === null ? self.list : self.editors;
}
