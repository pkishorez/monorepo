import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function LoadingRows() {
  return (
    <div
      aria-hidden
      className="mt-4 flex flex-col gap-4 rounded-card bg-card p-4 ring-(length:--hairline) ring-border"
    >
      <Skeleton className="h-6 w-36" />
      <div className="flex gap-3">
        {[0, 1].map((key) => (
          <div key={key} className="flex w-18 flex-col items-center gap-1.5">
            <Skeleton className="size-18 rounded-card" />
            <Skeleton className="h-3 w-12" />
          </div>
        ))}
      </div>
    </div>
  );
}
