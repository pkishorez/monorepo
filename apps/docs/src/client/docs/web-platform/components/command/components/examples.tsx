import {
  CalendarIcon,
  FilePlusIcon,
  FolderPlusIcon,
  LogOutIcon,
  SettingsIcon,
  UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@kestack/web-platform/ui/components/command';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Two command menus: one in the page, with groups, icons, shortcuts and
 * a message when nothing matches, and the same commands in a palette
 * opened from a Button, which closes when a command runs. Each says
 * which command ran last.
 */

function Commands({
  onAction,
}: {
  readonly onAction: (value: string) => void;
}) {
  return (
    <Command onAction={onAction}>
      <CommandInput aria-label="Search commands" placeholder="Search…" />
      <CommandEmpty>No command matches.</CommandEmpty>
      <CommandList>
        <CommandGroup>
          <CommandGroupLabel>Files</CommandGroupLabel>
          <CommandItem value="New file" shortcut="mod+alt+n">
            <FilePlusIcon aria-hidden="true" />
            New file
            <CommandShortcut />
          </CommandItem>
          <CommandItem value="New folder">
            <FolderPlusIcon aria-hidden="true" />
            New folder
          </CommandItem>
          <CommandItem value="Schedule" keywords={['calendar', 'later']}>
            <CalendarIcon aria-hidden="true" />
            Schedule
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup>
          <CommandGroupLabel>Account</CommandGroupLabel>
          <CommandItem value="Profile">
            <UserIcon aria-hidden="true" />
            Profile
          </CommandItem>
          <CommandItem value="Settings" shortcut="mod+alt+s">
            <SettingsIcon aria-hidden="true" />
            Settings
            <CommandShortcut />
          </CommandItem>
          <CommandItem value="Sign out">
            <LogOutIcon aria-hidden="true" />
            Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function Ran({ value }: { readonly value: string | null }) {
  return (
    <p className="text-caption text-muted-foreground">
      {value ? `Ran: ${value}` : 'Nothing run yet.'}
    </p>
  );
}

function InPage() {
  const [ran, setRan] = useState<string | null>(null);
  return (
    <>
      <Commands onAction={setRan} />
      <Ran value={ran} />
    </>
  );
}

function Palette() {
  const [open, setOpen] = useState(false);
  const [ran, setRan] = useState<string | null>(null);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Search commands
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Commands">
        <Commands
          onAction={(value) => {
            setOpen(false);
            setRan(value);
          }}
        />
      </CommandDialog>
      <Ran value={ran} />
    </>
  );
}

const EXAMPLES = [
  {
    title: 'In the page',
    about: 'Type “fold” to narrow it, or “zz” for the empty message.',
    shown: <InPage />,
    tall: true,
  },
  {
    title: 'As a palette',
    about: 'A Command in a dialog, closed when a command runs.',
    shown: <Palette />,
    tall: false,
  },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div
              className={
                example.tall
                  ? 'flex flex-col gap-2'
                  : 'flex min-h-28 flex-1 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50'
              }
            >
              {example.shown}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
