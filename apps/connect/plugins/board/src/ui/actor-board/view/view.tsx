import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { BoardShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof BoardShape> & {
  readonly columns: ReactNode;
};

export function Body({ model, columns }: BodyProps) {
  if (model.cards === null)
    return (
      <div className="grid h-full place-items-center">
        {model.failed === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{model.failed}</p>
        )}
      </div>
    );
  return (
    <main className="flex h-full flex-col gap-6 overflow-y-auto p-4 sm:p-6 md:overflow-hidden">
      <header className="flex items-baseline gap-2">
        <h1 className="text-bar">Board</h1>
        <span className="truncate text-caption text-muted-foreground">
          on {model.computer}
        </span>
      </header>
      <div className="grid items-start gap-4 md:min-h-0 md:flex-1 md:grid-cols-3 md:grid-rows-[minmax(0,1fr)]">
        {columns}
      </div>
    </main>
  );
}
