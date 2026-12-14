import { EllipsisIcon, MonitorIcon, ShieldAlertIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../../../logic/shared/index.ts';
import type { PluginRow } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  Failure,
  GlyphTile,
  useOpened,
} from '../../../../../view/shared/index.ts';

const INDENT = 'ml-16';

export function PluginCard({
  row,
  onChange,
  onDismiss,
  onReview,
}: {
  readonly row: PluginRow;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
  readonly onReview: () => void;
}) {
  const heading = useId();
  const removing = useOpened();
  const { failure } = row;
  return (
    <section
      aria-labelledby={heading}
      aria-busy={row.removing || undefined}
      className={cn(
        'rounded-card bg-foreground/[0.025] ring-1 ring-border/70 ring-inset transition-opacity duration-200 ease-out motion-reduce:transition-none',
        row.removing && 'pointer-events-none opacity-50',
      )}
    >
      <header className="flex items-center gap-3 py-3 pr-2 pl-4">
        <GlyphTile plugin={row.plugin} title={row.title} />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={heading} className="truncate text-bar">
            {row.title}
          </h2>
          <p className="truncate text-caption text-muted-foreground">
            {row.removing ? 'Removing…' : row.origin}
          </p>
        </div>
        <Menu>
          <MenuTrigger
            render={<Button variant="ghost" size="icon" />}
            aria-label={`More for ${row.title}`}
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent side="bottom" align="end" className="w-52">
            <MenuItem destructive onClick={() => removing.onOpenChange(true)}>
              Remove…
            </MenuItem>
          </MenuContent>
        </Menu>
      </header>
      {row.uses.length > 0 && (
        <p
          className={cn(
            INDENT,
            'pr-4 pb-3 text-caption text-pretty text-muted-foreground',
          )}
        >
          {row.uses.join(' · ')}
        </p>
      )}
      {(row.asksMore || failure !== null) && (
        <div className={cn(INDENT, 'flex flex-col gap-2 pr-4 pb-3')}>
          {row.asksMore && (
            <div className="flex items-center gap-3 rounded-surface bg-muted/60 py-1.5 pr-1.5 pl-3">
              <ShieldAlertIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
              <p className="min-w-0 flex-1 text-label text-pretty">
                Its update asks to use more.
              </p>
              <Button size="sm" variant="secondary" onClick={onReview}>
                Review
              </Button>
            </div>
          )}
          {failure !== null && (
            <Failure
              attempt={failure.attempt}
              reason={failure.reason}
              onRetry={() => onChange(failure.change)}
              onDismiss={() => onDismiss(failure.id)}
            />
          )}
        </div>
      )}
      {row.places.length > 0 && (
        <ul
          aria-label={`Computers that run ${row.title}`}
          className={cn(INDENT, 'pb-1')}
        >
          {row.places.map((place) => (
            <li
              key={place.computer}
              className="border-t-(length:--hairline) border-border/70"
            >
              <label className="flex min-h-11 cursor-pointer items-center gap-3 pr-4">
                <MonitorIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-label font-normal',
                    !place.on && 'text-muted-foreground',
                  )}
                >
                  {place.name}
                </span>
                {place.busy && (
                  <span className="shrink-0 text-caption text-muted-foreground">
                    {place.on ? 'Turning on…' : 'Turning off…'}
                  </span>
                )}
                <Switch
                  checked={place.on}
                  disabled={place.busy}
                  aria-label={`${row.title} on ${place.name}`}
                  onCheckedChange={(on: boolean) =>
                    onChange(
                      on
                        ? {
                            _tag: 'TurnOn',
                            computer: place.computer,
                            plugin: row.plugin,
                            runner: place.runner,
                          }
                        : {
                            _tag: 'TurnOff',
                            computer: place.computer,
                            plugin: row.plugin,
                          },
                    )
                  }
                />
              </label>
              {place.failure !== null && (
                <Failure
                  className="mr-4 mb-3"
                  attempt={place.failure.attempt}
                  reason={place.failure.reason}
                  onDismiss={() =>
                    place.failure !== null && onDismiss(place.failure.id)
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmSheet
        opened={removing}
        title={`Remove ${row.title}?`}
        description="Every Computer stops it. Its data stays on each Computer, so adding it again picks up where it left off."
        action="Remove"
        onConfirm={() => onChange({ _tag: 'RemovePlugin', plugin: row.plugin })}
      />
    </section>
  );
}
