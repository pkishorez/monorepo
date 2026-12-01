import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  Nested,
  NestedItem,
  Page,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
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
import {
  ListCaption,
  ListSection,
  ListText,
  ListTitle,
} from '@kestack/web-platform/ui/blocks/list';
import { router, SETTINGS_SECTIONS } from '../../../logic/shared/index.ts';
import { Theme, usePendingPress } from '../../../view/shared/index.ts';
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

type Self = ViewPropsOf<typeof SettingsShape>;

const TITLES = {
  account: 'Account',
  appearance: 'Appearance',
  data: 'Saved data',
} as const;

export function Sections({ props }: Self) {
  return (
    <Nested title="Settings">
      {SETTINGS_SECTIONS.map((section) => (
        <NestedItem
          key={section}
          link={<Router.Link to={router.Settings({ section })} />}
          current={props.section === section}
        >
          {TITLES[section]}
        </NestedItem>
      ))}
    </Nested>
  );
}

export function Body(self: Self & { readonly switcher: ReactNode }) {
  const { section } = self.props;
  return (
    <Page title={TITLES[section]}>
      {section === 'account' ? (
        <Account {...self} />
      ) : section === 'appearance' ? (
        <Appearance />
      ) : (
        <Data {...self} />
      )}
    </Page>
  );
}

function Account(self: Self & { readonly switcher: ReactNode }) {
  const saved = savedOf(self);
  return (
    <>
      <ListSection title="Account">
        <div className="flex items-center justify-between gap-3">
          <ListText>
            <ListTitle>{saved.who?.name ?? 'Signed out'}</ListTitle>
            {saved.who && <ListCaption>{saved.who.email}</ListCaption>}
          </ListText>
          {self.switcher}
        </div>
      </ListSection>
      <p className="mt-10 text-caption text-muted-foreground tabular-nums">
        Connect {VERSION}
      </p>
    </>
  );
}

function Appearance() {
  const { theme, setTheme } = Theme.useTheme();
  return (
    <ListSection title="Theme">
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
    </ListSection>
  );
}

function Data(self: Self) {
  const { model, send } = self;
  const saved = savedOf(self);
  const storage = storageOf(self);
  const press = usePendingPress(model.pending);
  return (
    <>
      <ListSection title="Saved on this phone">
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
          flush="start"
          onClick={() => send({ _tag: 'ClearOpened' })}
          className="mt-1"
        >
          Clear saved data
        </Button>
        {model.cleared && (
          <p role="status" className="text-caption text-muted-foreground">
            Cleared. It fills again as you use the App.
          </p>
        )}
      </ListSection>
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
    </>
  );
}
