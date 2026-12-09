import { useSyncExternalStore } from 'react';
import type { PageChrome } from '@kestack/connect-plugin/page-runtime';
import type { Ask } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { toast } from '@kestack/web-platform/ui/components/toast';

interface Asking {
  readonly ask: Ask;
  readonly answer: (yes: boolean) => void;
}

const asked = (() => {
  let now: Asking | null = null;
  const heard = new Set<() => void>();
  const set = (next: Asking | null) => {
    now = next;
    for (const each of heard) each();
  };
  return {
    get: () => now,
    set,
    subscribe: (hear: () => void) => {
      heard.add(hear);
      return () => heard.delete(hear);
    },
  };
})();

export const pageChrome: PageChrome = {
  toast: (text, tone) => {
    if (tone === 'success') toast.success(text);
    else if (tone === 'error') toast.error(text);
    else toast(text);
  },
  confirm: (ask) =>
    new Promise<boolean>((resolve) => {
      asked.get()?.answer(false);
      asked.set({
        ask,
        answer: (yes) => {
          asked.set(null);
          resolve(yes);
        },
      });
    }),
};

export function Confirm() {
  const now = useSyncExternalStore(asked.subscribe, asked.get, () => null);
  return (
    <Dialog
      open={now !== null}
      onOpenChange={(open) => {
        if (!open) now?.answer(false);
      }}
    >
      {now !== null && (
        <DialogContent className="max-w-sm">
          <DialogTitle>{now.ask.title}</DialogTitle>
          <DialogDescription>{now.ask.body}</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <Button
              variant={now.ask.destructive === true ? 'destructive' : 'primary'}
              onClick={() => now.answer(true)}
            >
              {now.ask.confirm}
            </Button>
          </DialogActions>
        </DialogContent>
      )}
    </Dialog>
  );
}
