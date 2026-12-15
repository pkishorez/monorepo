import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { CheckIcon, XIcon } from 'lucide-react';

import type { Run } from '../../../../../../server/rpc/shots/contract/index.js';

export function Output({
  name,
  run,
  busy,
  onRun,
  onClose,
}: {
  readonly name: string;
  readonly run: Run | null;
  readonly busy: boolean;
  readonly onRun: () => void;
  readonly onClose: () => void;
}) {
  return (
    <Drawer open onOpenChange={(open) => open || onClose()}>
      <DrawerContent>
        <DrawerTitle>{name}</DrawerTitle>
        <DrawerDescription>
          {run === null
            ? 'It has not been played yet.'
            : run.failure === null
              ? 'Every step worked.'
              : 'It did not get to its end.'}
        </DrawerDescription>
        {run === null ? null : (
          <ol className="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto overscroll-contain">
            {run.steps.map(({ story, label, ok, reason }, index) => (
              <li key={index} className="flex gap-2.5">
                {ok ? (
                  <CheckIcon
                    aria-label="Worked"
                    className="mt-1 size-4 shrink-0 text-added"
                  />
                ) : (
                  <XIcon
                    aria-label="Failed"
                    className="mt-1 size-4 shrink-0 text-destructive"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-body [overflow-wrap:anywhere]">
                    {label === 'expect' ? 'Ends as it should' : label}
                  </span>
                  <span
                    className={
                      reason === null
                        ? 'block text-caption text-muted-foreground'
                        : 'block text-caption text-destructive'
                    }
                  >
                    {reason ?? story}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <DrawerActions>
          <Button disabled={busy} onClick={onRun}>
            Play it again
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
