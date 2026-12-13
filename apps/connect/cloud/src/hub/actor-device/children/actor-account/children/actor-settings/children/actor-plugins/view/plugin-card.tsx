import { EllipsisIcon, ShieldAlertIcon } from 'lucide-react';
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
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../../../logic/shared/index.ts';
import type { PluginRow } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  Failure,
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../../../view/shared/index.ts';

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
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        row.removing && 'pointer-events-none opacity-50',
      )}
    >
      <header className="flex items-center gap-3 pb-2">
        <GlyphTile plugin={row.plugin} title={row.title} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={heading} className="truncate text-bar">
            {row.title}
          </h2>
          <p className="truncate text-caption text-muted-foreground">
            {row.removing ? 'Removing…' : row.origin}
          </p>
        </div>
        <Menu>
          <MenuTrigger
            render={<Button variant="ghost" size="icon" flush="end" />}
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
        <p className="pb-2 text-caption text-pretty text-muted-foreground">
          {row.uses.join(' · ')}
        </p>
      )}
      {row.asksMore && (
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-muted/60 py-1.5 pr-1.5 pl-3">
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
          className="mb-2"
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => onChange(failure.change)}
          onDismiss={() => onDismiss(failure.id)}
        />
      )}
      {row.places.length > 0 && (
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Computers that run ${row.title}`}
        >
          {row.places.map((place) => (
            <ListItem key={place.computer} className={INSET_ITEM_CLASS}>
              <label className={rowClass({ press: false })}>
                <ListText>
                  <ListTitle>{place.name}</ListTitle>
                  {place.busy && (
                    <ListCaption>
                      {place.on ? 'Turning on…' : 'Turning off…'}
                    </ListCaption>
                  )}
                </ListText>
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
                  className="mr-(--gutter) mb-2 ml-(--gutter)"
                  attempt={place.failure.attempt}
                  reason={place.failure.reason}
                  onDismiss={() =>
                    place.failure !== null && onDismiss(place.failure.id)
                  }
                />
              )}
            </ListItem>
          ))}
        </List>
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
