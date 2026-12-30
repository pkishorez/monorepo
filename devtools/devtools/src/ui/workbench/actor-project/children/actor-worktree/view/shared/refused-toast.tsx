import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import type { Refused } from '../../shared/index.js';

export function RefusedToast({
  refused,
  onStopTests,
  onSeen,
}: {
  readonly refused: typeof Refused.Type | null;
  readonly onStopTests: () => void;
  readonly onSeen: () => void;
}) {
  return (
    <ToastNotice
      type="error"
      title={refused?.message ?? null}
      action={
        refused?.byTests === true
          ? { label: 'Stop tests', onAction: onStopTests }
          : null
      }
      onGone={onSeen}
    />
  );
}
