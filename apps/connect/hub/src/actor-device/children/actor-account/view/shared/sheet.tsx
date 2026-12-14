import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';

export interface Opening {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export interface Opened extends Opening {
  readonly round: number;
}

export function useOpened(): Opened {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  return {
    open,
    round,
    onOpenChange: (next) => {
      setOpen(next);
      if (next) setRound((count) => count + 1);
    },
  };
}

export function Sheet({
  opened,
  title,
  description,
  children,
}: {
  readonly opened: Opening;
  readonly title: ReactNode;
  readonly description: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Dialog
      phone="drawer"
      open={opened.open}
      onOpenChange={(open: boolean) => opened.onOpenChange(open)}
    >
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmSheet({
  opened,
  title,
  description,
  action,
  onConfirm,
}: {
  readonly opened: Opened;
  readonly title: string;
  readonly description: string;
  readonly action: string;
  readonly onConfirm: () => void;
}) {
  return (
    <Sheet opened={opened} title={title} description={description}>
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <DialogClose
          render={<Button variant="destructive" />}
          onClick={onConfirm}
        >
          {action}
        </DialogClose>
      </DialogActions>
    </Sheet>
  );
}
