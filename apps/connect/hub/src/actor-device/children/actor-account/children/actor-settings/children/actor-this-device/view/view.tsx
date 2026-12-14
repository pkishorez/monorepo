import type { ReactNode } from 'react';
import { ArrowUpRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  appsOf,
  bytesText,
  type Kept,
  peopleOf,
  storedRowsOf,
  type ThisDeviceShape,
} from '../logic/shared/index.ts';
import { ThemeMenu } from '../../../../../../../view/shared/index.ts';
import {
  ConfirmSheet,
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../../../view/shared/index.ts';

type Self = ViewPropsOf<typeof ThisDeviceShape>;

const SIZE = 'shrink-0 text-caption text-muted-foreground tabular-nums';

const NOTE = 'pt-2 text-caption text-pretty text-muted-foreground';

function Appearance() {
  return (
    <ListSection title="Appearance" className="mt-0">
      <List className={INSET_LIST_CLASS} aria-label="Appearance">
        <ListItem className={INSET_ITEM_CLASS}>
          <div className={rowClass({ press: false })}>
            <ListText>
              <ListTitle>Theme</ListTitle>
            </ListText>
            <ThemeMenu />
          </div>
        </ListItem>
      </List>
    </ListSection>
  );
}

function Persistence({ self }: { readonly self: Self }) {
  const kept = self.data.kept.value;
  if (kept === null || kept.persistence === 'unknown') return null;
  if (kept.persistence === 'kept')
    return (
      <ListItem className={INSET_ITEM_CLASS}>
        <div className={rowClass({ lines: 2, press: false })}>
          <ListText>
            <ListTitle>Kept by the browser</ListTitle>
            <ListCaption>It stays until you clear it.</ListCaption>
          </ListText>
        </div>
      </ListItem>
    );
  const asking = self.model.persisting;
  return (
    <ListItem className={INSET_ITEM_CLASS}>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>The browser may clear it</ListTitle>
          <ListCaption>
            {kept.persistence === 'refused'
              ? 'The browser said no. Adding Connect to the Home Screen often helps.'
              : 'When the device runs low on space.'}
          </ListCaption>
        </ListText>
        <Button
          variant="secondary"
          size="sm"
          disabled={asking}
          onClick={() => self.send({ _tag: 'PersistChosen' })}
        >
          {asking
            ? 'Asking…'
            : kept.persistence === 'refused'
              ? 'Ask again'
              : 'Keep it'}
        </Button>
      </div>
    </ListItem>
  );
}

function Stored({ self, kept }: { readonly self: Self; readonly kept: Kept }) {
  return (
    <>
      {storedRowsOf(kept, peopleOf(self)).map((row) => (
        <ListItem key={row.key} className={INSET_ITEM_CLASS}>
          <div className={rowClass({ lines: 2, press: false })}>
            <ListText>
              <ListTitle>{row.title}</ListTitle>
              <ListCaption>{row.caption}</ListCaption>
            </ListText>
            <span className={SIZE}>{bytesText(row.bytes)}</span>
          </div>
        </ListItem>
      ))}
    </>
  );
}

function Storage({ self }: { readonly self: Self }) {
  const kept = self.data.kept.value;
  return (
    <ListSection
      title="Storage on this device"
      className="mt-0"
      end={
        kept?.estimate === null || kept === null ? undefined : (
          <span className={SIZE}>About {bytesText(kept.estimate)}</span>
        )
      }
    >
      <List className={INSET_LIST_CLASS} aria-label="Storage on this device">
        {kept === null ? (
          [0, 1].map((row) => (
            <ListItem key={row} className={INSET_ITEM_CLASS}>
              <div
                role="status"
                aria-label="Measuring what Connect keeps"
                className={rowClass({ press: false })}
              >
                <span className="flex min-w-0 flex-1">
                  <Skeleton
                    className={row === 0 ? 'h-3.5 w-32' : 'h-3.5 w-24'}
                  />
                </span>
                <Skeleton className="h-3 w-12" />
              </div>
            </ListItem>
          ))
        ) : (
          <Stored self={self} kept={kept} />
        )}
        <Persistence self={self} />
      </List>
      {kept?.estimate !== null && kept !== null && (
        <p className={NOTE}>
          The total is the browser’s estimate for Connect’s address, with the
          copy of Connect it keeps for offline.
        </p>
      )}
    </ListSection>
  );
}

function Apps({ self }: { readonly self: Self }) {
  const apps = appsOf(self);
  return (
    <ListSection title="Apps on this device" className="mt-0">
      <p className="pb-2 text-caption text-pretty text-muted-foreground">
        Each app keeps its own copy at its own address. Open one to see what it
        keeps, and to clear it.
      </p>
      {apps.length === 0 ? (
        <p className="text-body text-muted-foreground">No apps yet.</p>
      ) : (
        <List navigable className={INSET_LIST_CLASS} aria-label="Apps">
          {apps.map((app) => (
            <ListItem
              key={app.plugin}
              divider="glyph"
              className={INSET_ITEM_CLASS}
            >
              {app.url === null ? (
                <div className={rowClass({ lines: 2, press: false })}>
                  <GlyphTile plugin={app.plugin} title={app.title} muted />
                  <ListText>
                    <ListTitle>{app.title}</ListTitle>
                    <ListCaption>
                      Its page can’t be reached from here
                    </ListCaption>
                  </ListText>
                </div>
              ) : (
                <a
                  {...ROW_DATA}
                  href={app.url}
                  target="_blank"
                  rel="noopener"
                  className={cn(rowClass({ lines: 2 }), 'no-underline')}
                >
                  <GlyphTile plugin={app.plugin} title={app.title} />
                  <ListText>
                    <ListTitle>{app.title}</ListTitle>
                    <ListCaption>What it keeps on this device</ListCaption>
                  </ListText>
                  <ArrowUpRightIcon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="sr-only">, opens in a new tab</span>
                </a>
              )}
            </ListItem>
          ))}
        </List>
      )}
    </ListSection>
  );
}

function Clear({ self }: { readonly self: Self }) {
  const asking = useOpened();
  const { clearing, failed } = self.model;
  return (
    <section className="flex flex-col gap-2 pb-6">
      <Button
        variant="secondary"
        disabled={clearing}
        onClick={() => asking.onOpenChange(true)}
      >
        {clearing ? 'Clearing…' : 'Clear Connect’s data on this device…'}
      </Button>
      {failed !== null && (
        <p role="alert" className="text-caption text-failed-foreground">
          {failed}
        </p>
      )}
      <ConfirmSheet
        opened={asking}
        title="Clear Connect’s data on this device?"
        description="This removes the Computers and apps Connect keeps here for every account, then reloads. You stay signed in, and your data stays on each Computer. Each app keeps its own copy: clear it from the app’s About."
        action="Clear and reload"
        onConfirm={() => self.send({ _tag: 'ClearChosen' })}
      />
    </section>
  );
}

export function Body(self: Self & { readonly version: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <Appearance />
      {self.version}
      <Storage self={self} />
      <Apps self={self} />
      <Clear self={self} />
    </div>
  );
}
