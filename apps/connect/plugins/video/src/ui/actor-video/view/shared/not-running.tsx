import { PlugZapIcon } from 'lucide-react';
import type { PluginStatus } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { statusLineOf } from '../../logic/shared/index.ts';

export type NotRunningProps = {
  readonly computer: string;
  readonly status: PluginStatus | null;
  readonly onStatus: () => void;
};

export function NotRunning({ computer, status, onStatus }: NotRunningProps) {
  const line = statusLineOf(status);
  return (
    <Empty>
      <EmptyIcon>
        <PlugZapIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Video isn’t running on {computer}</EmptyTitle>
      <EmptyDescription>
        {status?._tag === 'Failed' ? (
          <span className="text-failed-foreground">{line}</span>
        ) : (
          line
        )}
      </EmptyDescription>
      <EmptyActions>
        <Button variant="secondary" onClick={onStatus}>
          See what’s wrong
        </Button>
      </EmptyActions>
    </Empty>
  );
}
