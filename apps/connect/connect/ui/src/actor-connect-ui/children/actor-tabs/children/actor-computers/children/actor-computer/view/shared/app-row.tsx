import type { ReactNode } from 'react';
import {
  ArrowUpRightIcon,
  DownloadIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { BuildTime } from '@kestack/web-platform/ui/blocks/build-report';
import {
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AppUpdate } from '../../../../../../shared/index.ts';
import {
  AppGlyph,
  RowSaving,
  SavingRow,
} from '../../../../../../view/shared/index.ts';
import type { AppState } from '../../shared/index.ts';

export interface AppHere {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
  readonly state: AppState | null;
  readonly update: AppUpdate | null;
}

export function AppRow({
  app: { name, icon, description, state, update },
  about,
  computer,
  isAway,
  onOpen,
  onSettings,
  onUpdate,
  onRemove,
}: {
  readonly app: AppHere;
  readonly about: string;
  readonly computer: string;
  readonly isAway: boolean;
  readonly onOpen: () => void;
  readonly onSettings: () => void;
  readonly onUpdate: (() => void) | null;
  readonly onRemove: () => void;
}) {
  const waits = update !== null && !update.isUpdating;
  return (
    <ListItem divider="glyph">
      <SavingRow about={about} name={name}>
        <ContextMenu
          label={name}
          items={
            <>
              <MenuItem onSelect={onOpen}>
                <ArrowUpRightIcon aria-hidden />
                Open
              </MenuItem>
              {waits && onUpdate !== null && (
                <MenuItem onSelect={onUpdate}>
                  <DownloadIcon aria-hidden />
                  Update
                </MenuItem>
              )}
              <MenuSeparator />
              <MenuItem destructive onSelect={onRemove}>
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
            onClick={onSettings}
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
            <RowSaving about={about} />
            <ListChevron />
          </button>
        </ContextMenu>
      </SavingRow>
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

export function AddRow({
  label,
  onAdd,
  children,
}: {
  readonly label: string;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}) {
  return (
    <ListItem divider="glyph">
      <button
        type="button"
        {...ROW_DATA}
        aria-label={label}
        className={rowClass()}
        onClick={onAdd}
      >
        <ListGlyph>
          <PlusIcon aria-hidden />
        </ListGlyph>
        <ListText>
          <ListTitle>{children}</ListTitle>
        </ListText>
      </button>
    </ListItem>
  );
}
