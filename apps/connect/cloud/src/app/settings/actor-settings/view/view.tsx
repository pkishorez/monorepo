import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StackBack, StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Tabs,
  TabsList,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { Section, Theme, usePendingPress } from '../../../view/shared/index.ts';
import { VERSION } from './version.ts';
import {
  savedOf,
  type SettingsShape,
  storageOf,
} from '../logic/shared/index.ts';

const sizeOf = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export function Body(
  self: ViewPropsOf<typeof SettingsShape> & { readonly switcher: ReactNode },
) {
  const { model, send } = self;
  const saved = savedOf(self);
  const storage = storageOf(self);
  const { theme, setTheme } = Theme.useTheme();
  const press = usePendingPress(model.pending);
  return (
    <StackScreen
      start={
        <StackBack onUp={() => send({ _tag: 'Upped' })}>Connect</StackBack>
      }
      title="Settings"
      largeTitle="Settings"
      swipe={!model.clearing}
    >
      <Section title="Account">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-label">
              {saved.who?.name ?? 'Signed out'}
            </span>
            {saved.who && (
              <span className="truncate text-caption text-muted-foreground">
                {saved.who.email}
              </span>
            )}
          </div>
          {self.switcher}
        </div>
      </Section>
      <Section title="Appearance">
        <Tabs
          value={theme === 'dark' ? 'dark' : 'light'}
          onValueChange={(value) => {
            if (value === 'light' || value === 'dark') setTheme(value);
          }}
        >
          <TabsList variant="pill" aria-label="Theme">
            <TabsTab value="light">Light</TabsTab>
            <TabsTab value="dark">Dark</TabsTab>
          </TabsList>
        </Tabs>
        <p className="mt-2 text-caption text-muted-foreground">
          Set for this phone only.
        </p>
      </Section>
      <Section title="Saved on this phone">
        <p className="text-body tabular-nums">
          {storage === null ? 'Size unknown' : sizeOf(storage)}
          {saved.savedAt !== null && (
            <span className="text-muted-foreground">
              {' · refreshed '}
              <Freshness at={saved.savedAt} />
            </span>
          )}
        </p>
        <p className="mt-1 text-caption text-pretty text-muted-foreground">
          Your Computers keep their own data. This only clears the copy this
          phone shows when it’s offline.
        </p>
        <Button
          variant="ghost"
          onClick={() => send({ _tag: 'ClearOpened' })}
          className="-ml-3 mt-1"
        >
          Clear saved data
        </Button>
        {model.cleared && (
          <p role="status" className="text-caption text-muted-foreground">
            Cleared. It fills again as you use the App.
          </p>
        )}
      </Section>
      <p className="mt-10 font-mono text-caption text-muted-foreground">
        Connect {VERSION}
      </p>
      <Dialog
        open={model.clearing}
        onOpenChange={(open) => {
          if (!open) send({ _tag: 'ClearClosed' });
        }}
      >
        <DialogContent>
          <DialogTitle>Clear saved data?</DialogTitle>
          <DialogDescription>
            This phone forgets its copy of your Computers, to-dos and chats.
            Your Computers keep everything. Offline, this phone then shows
            nothing until it’s online again.
          </DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Keep it
            </DialogClose>
            <Button
              variant="destructive"
              onClick={press(() => send({ _tag: 'ClearConfirmed' }))}
            >
              Clear saved data
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </StackScreen>
  );
}
