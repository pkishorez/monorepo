import { Progress as Bar } from '@kestack/web-platform/ui/components/progress';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { TreeShape } from '../shape.js';
import { loadingOf, progressOfTree, refreshingOf } from '../shared/index.js';

type Self = ViewPropsOf<typeof TreeShape>;

export function Progress(self: Self) {
  if (loadingOf(self))
    return (
      <span aria-busy className="flex items-center gap-2">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-1 w-20 max-sm:hidden" />
      </span>
    );
  const { total, reviewed, changed, fresh } = progressOfTree(self);
  if (total === 0) return null;
  const since = changed + fresh;
  return (
    <span
      {...self.root}
      role="status"
      className="flex items-center gap-2 text-caption tabular-nums"
    >
      <span className="w-4">
        {refreshingOf(self) && (
          <Spinner aria-label="Refreshing" className="late size-3" />
        )}
      </span>
      <span className="font-mono">
        {reviewed} / {total}
      </span>
      <Bar
        value={reviewed}
        max={total}
        label="Files reviewed"
        className="w-20 max-sm:hidden"
      />
      {since > 0 && (
        <span className="text-(--change-modified) max-sm:hidden">
          {since} changed since
        </span>
      )}
    </span>
  );
}
