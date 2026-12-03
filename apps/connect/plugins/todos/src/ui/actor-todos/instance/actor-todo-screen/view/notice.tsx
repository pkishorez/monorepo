import { PlugZapIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { PluginStatus } from '@kestack/connect-plugin/ui';
import { statusLineOf } from '../../../logic/shared/index.ts';

type NoticeProps = {
  readonly computer: string;
  readonly status: PluginStatus | null;
  readonly onStatus: () => void;
};

export function Notice({ computer, status, onStatus }: NoticeProps) {
  return (
    <Empty>
      <EmptyIcon>
        <PlugZapIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Todos isn’t running on {computer}</EmptyTitle>
      <EmptyDescription>
        {status?._tag === 'Failed' ? (
          <span className="text-failed-foreground">{statusLineOf(status)}</span>
        ) : (
          statusLineOf(status)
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
