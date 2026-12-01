import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { VideoScreenShape } from '../logic/shared/index.ts';
import { failureOf } from '../logic/shared/selectors/index.ts';

export function Failed(self: ViewPropsOf<typeof VideoScreenShape>) {
  const failure = failureOf(self);
  return (
    failure !== null && (
      <div className="mt-5 rounded-3xl bg-failed-surface p-4 ring-1 ring-failed-border ring-inset">
        <p className="text-label text-failed-foreground">{failure.title}</p>
        <p className="mt-1.5 text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
          {failure.message}
        </p>
        <p className="mt-2 text-caption text-pretty text-muted-foreground">
          {failure.retry}
        </p>
      </div>
    )
  );
}
