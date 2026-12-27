import { PlusIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';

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
      className="flex flex-col gap-4 rounded-card border border-dashed border-foreground/25 p-5"
    >
      <h3 className="text-lede font-semibold text-balance">
        Your first Computer goes here
      </h3>
      <p className="text-body text-pretty text-muted-foreground">
        Open a terminal on the Computer you want to reach, and run this. Then
        sign in there as <span className="text-foreground">{email}</span>.
      </p>
      <Command />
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
          <button
            type="button"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-card border border-dashed border-foreground/20 px-4 text-label text-muted-foreground outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:text-foreground [&_svg]:size-4.5"
          />
        }
      >
        <PlusIcon aria-hidden />
        Connect another Computer
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Connect another Computer</DrawerTitle>
        <DrawerDescription>
          Run this in a terminal on it, and sign in there as {email}.
        </DrawerDescription>
        <div className="py-4">
          <Command />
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

function Command() {
  return (
    <div className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4">
      <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[15px] leading-6 whitespace-nowrap [scrollbar-width:none]">
        {COMMAND}
      </code>
      <CopyButton text={COMMAND} label="Copy the command" variant="surface">
        Copy
      </CopyButton>
    </div>
  );
}
