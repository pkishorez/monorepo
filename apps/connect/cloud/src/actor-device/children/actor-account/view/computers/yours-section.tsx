import { EllipsisIcon } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useId } from 'react';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { YoursRow } from '../../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../shared/index.ts';
import type { Actions } from './actions.ts';
import { DeleteDialog, useOpened } from './dialogs.tsx';
import { Failure } from './failure.tsx';
import { Reveal } from './reveal.tsx';

function OwnRow({
  row,
  actions,
}: {
  readonly row: YoursRow;
  readonly actions: Actions;
}) {
  const deleting = useOpened();
  return (
    <ListItem
      divider="glyph"
      aria-busy={row.deleting || undefined}
      className={cn(
        INSET_ITEM_CLASS,
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        row.deleting && 'pointer-events-none opacity-50',
      )}
    >
      <Reveal>
        <div className={rowClass({ lines: 2, press: false })}>
          <GlyphTile plugin={row.plugin} title={row.title} />
          <ListText>
            <ListTitle>{row.title}</ListTitle>
            <ListCaption>{row.deleting ? 'Deleting…' : row.about}</ListCaption>
          </ListText>
          <Menu>
            <MenuTrigger
              render={<Button variant="ghost" size="icon" flush="end" />}
              aria-label={`More for ${row.title}`}
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
            <MenuContent side="bottom" align="end" className="w-52">
              <MenuItem destructive onClick={() => deleting.onOpenChange(true)}>
                Delete…
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
        {row.failure !== null && (
          <Failure
            className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
            write={row.failure}
            onRetry={() =>
              row.failure !== null && actions.change(row.failure.change)
            }
            onDismiss={() =>
              row.failure !== null && actions.dismiss(row.failure.id)
            }
          />
        )}
        <DeleteDialog
          opened={deleting}
          title={row.title}
          onDelete={() =>
            actions.change({ _tag: 'Delete', plugin: row.plugin })
          }
        />
      </Reveal>
    </ListItem>
  );
}

export function YoursSection({
  yours,
  actions,
}: {
  readonly yours: ReadonlyArray<YoursRow>;
  readonly actions: Actions;
}) {
  const heading = useId();
  if (yours.length === 0) return null;
  return (
    <section aria-labelledby={heading} className="pt-6">
      <header className="flex flex-col gap-0.5 pb-3">
        <h2 id={heading} className="text-bar">
          Yours
        </h2>
        <p className="text-caption text-muted-foreground">
          Plugins you uploaded. Only you see them.
        </p>
      </header>
      <List className={INSET_LIST_CLASS} aria-label="Your Plugins">
        <AnimatePresence initial={false}>
          {yours.map((row) => (
            <OwnRow key={row.plugin} row={row} actions={actions} />
          ))}
        </AnimatePresence>
      </List>
    </section>
  );
}
