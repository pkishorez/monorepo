import { PlugZapIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { PluginStatus } from '@kestack/connect/plugin';
import { statusLineOf } from '../logic/shared/index.ts';

type NoticeProps = {
  readonly computer: string;
  readonly status: PluginStatus | null;
  readonly onStatus: () => void;
};

export function Notice({ computer, status, onStatus }: NoticeProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-2 py-12 text-center">
      <span className="mb-1 flex size-9 items-center justify-center rounded-lg bg-muted [&_svg]:size-4.5">
        <PlugZapIcon aria-hidden />
      </span>
      <p className="text-[16px] leading-6 font-medium text-balance">
        Todos isn’t running on {computer}
      </p>
      <p
        className={
          status?._tag === 'Failed'
            ? 'text-caption text-pretty text-failed-foreground'
            : 'text-caption text-pretty text-muted-foreground'
        }
      >
        {statusLineOf(status)}
      </p>
      <Button variant="secondary" onClick={onStatus} className="mt-2">
        See what’s wrong
      </Button>
    </div>
  );
}
