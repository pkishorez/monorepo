import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function LoadingRows() {
  return (
    <div aria-hidden className="flex flex-col gap-3 pt-4">
      <Skeleton className="h-11 w-40" />
      <Skeleton className="size-18 rounded-card" />
    </div>
  );
}
