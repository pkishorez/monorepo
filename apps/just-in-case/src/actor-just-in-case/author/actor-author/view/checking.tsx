import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Paper } from '../../../view/shared/index.ts';

export function Checking() {
  return (
    <Paper busy>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </Paper>
  );
}
