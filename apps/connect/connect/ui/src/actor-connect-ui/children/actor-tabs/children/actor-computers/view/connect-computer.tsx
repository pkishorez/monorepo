import { PlusIcon } from 'lucide-react';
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
import { Command } from './shared/index.ts';

const COMMAND = 'npx @kestack/connect';

export function FirstComputer({
  email,
  isReading,
  onReload,
}: {
  readonly email: string;
  readonly isReading: boolean;
  readonly onReload: () => void;
}) {
  return (
    <section
      aria-label="Your first Computer"
      className="mt-3 flex flex-col gap-4 rounded-card border border-dashed border-foreground/25 p-5"
    >
      <h3 className="text-lede font-semibold text-balance">
        Your first Computer goes here
      </h3>
      <p className="text-body text-pretty text-muted-foreground">
        Open a terminal on the Computer you want to reach, and run this. Then
        sign in there as <span className="text-foreground">{email}</span>.
      </p>
      <Command>{COMMAND}</Command>
      <Button
        variant="secondary"
        className="self-start"
        disabled={isReading}
        onClick={onReload}
      >
        I’ve signed in there
      </Button>
    </section>
  );
}

export function ConnectAnother({
  email,
  onReload,
}: {
  readonly email: string;
  readonly onReload: () => void;
}) {
  return (
    <Drawer>
      <DrawerTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Connect another Computer"
          />
        }
      >
        <PlusIcon aria-hidden />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Connect another Computer</DrawerTitle>
        <DrawerDescription>
          Run this in a terminal on it, and sign in there as {email}.
        </DrawerDescription>
        <div className="py-4">
          <Command>{COMMAND}</Command>
        </div>
        <DrawerActions>
          <DrawerClose render={<Button />} onClick={onReload}>
            I’ve signed in there
          </DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
