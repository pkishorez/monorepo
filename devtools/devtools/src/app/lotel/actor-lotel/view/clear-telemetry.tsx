import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { Trash2Icon } from 'lucide-react';
import type { Clearing } from '../logic/shared/index.js';

export function ClearTelemetry({
  clearing,
  onAsk,
  onDismiss,
  onConfirm,
}: {
  clearing: Clearing;
  onAsk: () => void;
  onDismiss: () => void;
  onConfirm: () => void;
}) {
  const isClearing = clearing === 'clearing';
  return (
    <div className="flex items-center justify-end gap-1">
      <Drawer
        open={clearing !== 'idle'}
        onOpenChange={(open) => (open ? onAsk() : onDismiss())}
      >
        <DrawerTrigger
          aria-label="Clear all records"
          render={
            <Button variant="ghost" size="icon-sm">
              <Trash2Icon />
            </Button>
          }
        />
        <DrawerContent>
          <DrawerTitle>Clear all telemetry?</DrawerTitle>
          <DrawerDescription>
            This deletes every trace and log from the DevTools server and resets
            the local view.
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose
              disabled={isClearing}
              render={<Button variant="secondary" />}
            >
              Cancel
            </DrawerClose>
            <Button
              variant="destructive"
              disabled={isClearing}
              onClick={onConfirm}
            >
              {isClearing ? 'Clearing…' : 'Clear all records'}
            </Button>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
