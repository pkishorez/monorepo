import { EllipsisIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  ListCaption,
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
import type { OnRow, PluginRow, Write } from '../../logic/shared/index.ts';
import { GlyphTile, INSET_ITEM_CLASS } from '../shared/index.ts';
import type { Actions } from './actions.ts';
import { RunnerDialog, TurnOffDialog, useOpened } from './dialogs.tsx';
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

function Status({ on }: { readonly on: OnRow }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <StatusDot tone={on.shown.tone} stale={on.shown.stale} />
      <span className="truncate">
        {on.shown.line}
        {on.runner === 'docker' ? ' · Docker' : ''}
      </span>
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

export function EnabledRow({
  row,
  place,
}: {
  readonly row: PluginRow;
  readonly place: Place;
}) {
  const choosing = useOpened();
  const turningOff = useOpened();
  const { on } = row;
  if (on === null) return null;
  const at = { computer: place.computer, plugin: row.plugin };
  const busy = on.pending !== null;
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <Reveal>
        <div className={rowClass({ lines: 2, press: false })}>
          <GlyphTile plugin={row.plugin} title={row.title} />
          <ListText>
            <ListTitle>{row.title}</ListTitle>
            <ListCaption>
              <Status on={on} />
            </ListCaption>
          </ListText>
          <More label={`More for ${row.title}`}>
            {on.running ? (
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
            <MenuItem
              disabled={busy}
              onClick={() => choosing.onOpenChange(true)}
            >
              Change Runner…
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              disabled={busy}
              destructive
              onClick={() => turningOff.onOpenChange(true)}
            >
              Turn off…
            </MenuItem>
          </More>
        </div>
        {row.failure !== null && (
          <Failure
            className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
            write={row.failure}
            {...retried(row.failure, place)}
          />
        )}
        <RunnerDialog
          key={`runner-${choosing.round}`}
          opened={choosing}
          title={row.title}
          runner={on.runner}
          onChoose={(runner) =>
            place.actions.change({ _tag: 'TurnOn', ...at, runner })
          }
        />
        <TurnOffDialog
          key={`off-${turningOff.round}`}
          opened={turningOff}
          title={row.title}
          computer={place.computerName}
          onTurnOff={() => place.actions.change({ _tag: 'TurnOff', ...at })}
        />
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
          <GlyphTile plugin={row.plugin} title={row.title} muted />
          <ListText>
            <ListTitle>{row.title}</ListTitle>
            <ListCaption>{row.about}</ListCaption>
          </ListText>
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Turn on ${row.title}`}
            onClick={() =>
              place.actions.change({
                _tag: 'TurnOn',
                computer: place.computer,
                plugin: row.plugin,
                runner: 'process',
              })
            }
          >
            Turn on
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
