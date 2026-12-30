import {
  ArrowUpRightIcon,
  DownloadIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { BuildTime } from '@kestack/web-platform/ui/blocks/build-report';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AppUpdate } from '../../../../../shared/index.ts';
import { AppGlyph, AppIcon } from '../../../../../view/shared/index.ts';
import type { AppState } from '../shared/index.ts';

export interface AppHere {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
  readonly state: AppState | null;
  readonly update: AppUpdate | null;
}

interface Asks {
  readonly onOpen: (app: string) => void;
  readonly onSettings: (app: string) => void;
  readonly onUpdate: (app: string) => void;
  readonly onRemove: (app: string) => void;
}

export function Apps({
  computer,
  isAway,
  apps,
  onAdd,
  ...asks
}: Asks & {
  readonly computer: string;
  readonly isAway: boolean;
  readonly apps: ReadonlyArray<AppHere>;
  readonly onAdd: () => void;
}) {
  return (
    <ListSection title="Apps" className="mt-4">
      <List card settles navigable aria-label={`Apps on ${computer}`}>
        {apps.map((app) => (
          <AppRow
            key={app.id}
            app={app}
            computer={computer}
            isAway={isAway}
            {...asks}
          />
        ))}
        <ListItem key="add" divider="glyph">
          <button
            type="button"
            {...ROW_DATA}
            aria-label={`Add an App to ${computer}`}
            className={rowClass()}
            onClick={onAdd}
          >
            <ListGlyph>
              <PlusIcon aria-hidden />
            </ListGlyph>
            <ListText>
              <ListTitle>Add an App</ListTitle>
            </ListText>
          </button>
        </ListItem>
      </List>
    </ListSection>
  );
}

function AppRow({
  app: { id, name, icon, description, state, update },
  computer,
  isAway,
  onOpen,
  onSettings,
  onUpdate,
  onRemove,
}: Asks & {
  readonly app: AppHere;
  readonly computer: string;
  readonly isAway: boolean;
}) {
  const waits = update !== null && !update.isUpdating;
  return (
    <ListItem divider="glyph">
      <ContextMenu
        label={name}
        items={
          <>
            <MenuItem onSelect={() => onOpen(id)}>
              <ArrowUpRightIcon aria-hidden />
              Open
            </MenuItem>
            {waits && (
              <MenuItem onSelect={() => onUpdate(id)}>
                <DownloadIcon aria-hidden />
                Update
              </MenuItem>
            )}
            <MenuSeparator />
            <MenuItem destructive onSelect={() => onRemove(id)}>
              <Trash2Icon aria-hidden />
              Remove from {computer}
            </MenuItem>
          </>
        }
      >
        <button
          type="button"
          {...ROW_DATA}
          aria-label={`${name} on ${computer}`}
          aria-description={waits ? 'Update available' : state?.line}
          className={rowClass({ lines: 2 })}
          onClick={() => onSettings(id)}
        >
          <span
            className={cn(
              'transition-opacity duration-200 ease-out',
              isAway && 'opacity-50',
            )}
          >
            <AppGlyph icon={icon} />
          </span>
          <ListText>
            <ListTitle>{name}</ListTitle>
            <ListCaption>
              <Line state={state} description={description} />
            </ListCaption>
          </ListText>
          {waits && (
            <span className="flex shrink-0 items-center gap-1.5 text-caption">
              <StatusDot tone="waiting" />
              Update
            </span>
          )}
          <ListChevron />
        </button>
      </ContextMenu>
    </ListItem>
  );
}

function Line({ state, description }: Pick<AppHere, 'state' | 'description'>) {
  if (state === null) return description;
  return (
    <span className={cn(state.isWrong && 'text-destructive')}>
      {state.line}
      {state.buildingSince !== null && (
        <>
          {' '}
          <BuildTime since={state.buildingSince} />
        </>
      )}
    </span>
  );
}

export function NoApps({
  computer,
  icons,
  isNext,
  onAdd,
}: {
  readonly computer: string;
  readonly icons: ReadonlyArray<string>;
  readonly isNext: boolean;
  readonly onAdd: () => void;
}) {
  return (
    <section
      aria-label="Its first App"
      className="mt-4 flex flex-col items-center gap-5 rounded-card bg-card px-5 py-8 text-center ring-(length:--hairline) ring-border"
    >
      <span aria-hidden className="flex gap-2 [&_svg]:size-6">
        {icons.slice(0, 3).map((icon) => (
          <span
            key={icon}
            className="grid size-13 place-items-center rounded-card bg-foreground/7"
          >
            <AppIcon icon={icon} />
          </span>
        ))}
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lede font-semibold">Give it something to do</h2>
        <p className="text-label font-normal text-balance text-muted-foreground">
          An App runs on this Computer, and opens from any of your devices.
        </p>
      </div>
      <Button
        variant={isNext ? 'primary' : 'secondary'}
        aria-label={`Add an App to ${computer}`}
        onClick={onAdd}
      >
        Add an App
      </Button>
    </section>
  );
}
