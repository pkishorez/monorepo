import { EllipsisIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type {
  InstanceRow,
  PluginRow,
  Write,
} from '../../logic/shared/index.ts';
import { GlyphTile, INSET_ITEM_CLASS } from '../shared/index.ts';
import type { Actions } from './actions.ts';
import { AddInstanceDialog, DeleteDialog, useOpened } from './dialogs.tsx';
import { Failure } from './failure.tsx';
import { Reveal } from './reveal.tsx';

export interface Place {
  readonly computer: string;
  readonly computerName: string;
  readonly actions: Actions;
}

const retried = (write: Write, { actions }: Place) => ({
  onRetry: () => actions.change(write.change),
  onDismiss: () => actions.dismiss(write.id),
});

function Status({ instance }: { readonly instance: InstanceRow }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <StatusDot tone={instance.shown.tone} stale={instance.shown.stale} />
      <span className="truncate">{instance.shown.line}</span>
    </span>
  );
}

function More({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost" size="icon" flush="end" />}
        aria-label={label}
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent side="bottom" align="end" className="w-52">
        {children}
      </MenuContent>
    </Menu>
  );
}

function InstanceItems({
  plugin,
  instance,
  place,
  onDelete,
}: {
  readonly plugin: string;
  readonly instance: InstanceRow;
  readonly place: Place;
  readonly onDelete: () => void;
}) {
  const at = { computer: place.computer, plugin, name: instance.name };
  const busy = instance.pending !== null;
  return (
    <>
      {instance.running ? (
        <MenuItem
          disabled={busy}
          onClick={() => place.actions.change({ _tag: 'Stop', ...at })}
        >
          Stop
        </MenuItem>
      ) : (
        <MenuItem
          disabled={busy}
          onClick={() => place.actions.change({ _tag: 'Start', ...at })}
        >
          Start
        </MenuItem>
      )}
      <MenuItem disabled={busy} destructive onClick={onDelete}>
        {instance.name === 'default' ? 'Turn off…' : 'Delete…'}
      </MenuItem>
    </>
  );
}

function NestedInstance({
  row,
  instance,
  place,
}: {
  readonly row: PluginRow;
  readonly instance: InstanceRow;
  readonly place: Place;
}) {
  const deleting = useOpened();
  return (
    <li className="relative before:absolute before:top-0 before:right-2 before:left-[calc(var(--gutter)+48px+20px)] before:border-t-(length:--hairline) before:border-border before:content-['']">
      <div className={rowClass({ lines: 2, press: false })}>
        <span aria-hidden className="w-9 shrink-0" />
        <ListDot tone={instance.shown.tone} stale={instance.shown.stale} />
        <ListText>
          <ListTitle>{instance.name}</ListTitle>
          <ListCaption>
            {instance.shown.line}
            {instance.runner === 'docker' ? ' · Docker' : ''}
          </ListCaption>
        </ListText>
        <More label={`More for ${instance.name}`}>
          <InstanceItems
            plugin={row.plugin}
            instance={instance}
            place={place}
            onDelete={() => deleting.onOpenChange(true)}
          />
        </More>
      </div>
      {instance.failure !== null && (
        <Failure
          className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
          write={instance.failure}
          {...retried(instance.failure, place)}
        />
      )}
      <DeleteDialog
        key={deleting.round}
        opened={deleting}
        title={row.title}
        name={instance.name}
        computer={place.computerName}
        onDelete={() =>
          place.actions.change({
            _tag: 'Delete',
            computer: place.computer,
            plugin: row.plugin,
            name: instance.name,
          })
        }
      />
    </li>
  );
}

export function EnabledRow({
  row,
  place,
}: {
  readonly row: PluginRow;
  readonly place: Place;
}) {
  const adding = useOpened();
  const deleting = useOpened();
  const { single } = row;
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <Reveal>
        <div className={rowClass({ lines: 2, press: false })}>
          <GlyphTile plugin={row.plugin} title={row.title} local={row.local} />
          <ListText>
            <ListTitle>{row.title}</ListTitle>
            <ListCaption>
              {single !== null ? (
                <Status instance={single} />
              ) : (
                `${row.instances.length} instances`
              )}
            </ListCaption>
          </ListText>
          <More label={`More for ${row.title}`}>
            {single !== null && (
              <>
                <InstanceItems
                  plugin={row.plugin}
                  instance={single}
                  place={place}
                  onDelete={() => deleting.onOpenChange(true)}
                />
                <MenuSeparator />
              </>
            )}
            <MenuItem onClick={() => adding.onOpenChange(true)}>
              Add an instance…
            </MenuItem>
          </More>
        </div>
        {single !== null && single.failure !== null && (
          <Failure
            className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
            write={single.failure}
            {...retried(single.failure, place)}
          />
        )}
        {row.failure !== null && (
          <Failure
            className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
            write={row.failure}
            {...retried(row.failure, place)}
          />
        )}
        {single === null && (
          <ul aria-label={`Instances of ${row.title}`}>
            {row.instances.map((instance) => (
              <NestedInstance
                key={instance.name}
                row={row}
                instance={instance}
                place={place}
              />
            ))}
          </ul>
        )}
        <AddInstanceDialog
          key={`add-${adding.round}`}
          opened={adding}
          title={row.title}
          taken={row.instances.map(({ name }) => name)}
          onAdd={(name, runner) =>
            place.actions.change({
              _tag: 'Add',
              computer: place.computer,
              plugin: row.plugin,
              name,
              runner,
            })
          }
        />
        {single !== null && (
          <DeleteDialog
            key={`delete-${deleting.round}`}
            opened={deleting}
            title={row.title}
            name={single.name}
            computer={place.computerName}
            onDelete={() =>
              place.actions.change({
                _tag: 'Delete',
                computer: place.computer,
                plugin: row.plugin,
                name: single.name,
              })
            }
          />
        )}
      </Reveal>
    </ListItem>
  );
}

export function AvailableRow({
  row,
  place,
}: {
  readonly row: PluginRow;
  readonly place: Place;
}) {
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <Reveal>
        <div className={rowClass({ lines: 2, press: false })}>
          <GlyphTile
            plugin={row.plugin}
            title={row.title}
            local={row.local}
            muted
          />
          <ListText>
            <ListTitle>{row.title}</ListTitle>
            <ListCaption>
              {row.local ? `On this Computer only · ${row.about}` : row.about}
            </ListCaption>
          </ListText>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Enable ${row.title}`}
            onClick={() =>
              place.actions.change({
                _tag: 'Add',
                computer: place.computer,
                plugin: row.plugin,
                name: 'default',
                runner: 'process',
              })
            }
          >
            Enable
          </Button>
        </div>
        {row.failure !== null && (
          <Failure
            className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
            write={row.failure}
            {...retried(row.failure, place)}
          />
        )}
      </Reveal>
    </ListItem>
  );
}
