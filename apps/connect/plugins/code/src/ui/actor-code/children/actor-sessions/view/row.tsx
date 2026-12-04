import { ArchiveIcon, ArchiveRestoreIcon, EllipsisIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/routing';
import { NestedItem } from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { sessionRouteOf } from '../../../logic/shared/index.ts';
import type { Row } from '../logic/shared/index.ts';

export interface SessionRowProps {
  readonly row: Row;
  readonly meta: string | null;
  readonly settled: boolean;
  readonly seen: (element: HTMLElement | null) => void;
  readonly onSettle: () => void;
  readonly onUnsettle: () => void;
}

export function SessionRow({
  row,
  meta,
  settled,
  seen,
  onSettle,
  onUnsettle,
}: SessionRowProps) {
  return (
    <SwipeRow
      direction="left"
      tone="quiet"
      enabled={!settled && row.writable}
      sounds={false}
      label={
        <>
          <ArchiveIcon aria-hidden /> Settle
        </>
      }
      onSwipe={onSettle}
      className="rounded-md"
    >
      <div
        ref={seen}
        data-key={row.key}
        data-session={row.id}
        className="flex min-w-0 items-center"
      >
        <div className="min-w-0 flex-1">
          <NestedItem
            current={row.current}
            link={
              <Router.Link
                to={sessionRouteOf({ key: row.key, session: row.id })}
              />
            }
            start={<StatusDot tone={row.tone} />}
            end={
              row.needsYou ? <Badge variant="primary">needs you</Badge> : null
            }
          >
            {row.title}
            {meta !== null && (
              <span className="text-muted-foreground"> · {meta}</span>
            )}
          </NestedItem>
        </div>
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="quiet"
                size="icon-sm"
                aria-label={`More for ${row.title}`}
              />
            }
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            {settled ? (
              <MenuItem disabled={!row.writable} onClick={onUnsettle}>
                <ArchiveRestoreIcon aria-hidden /> Unsettle
              </MenuItem>
            ) : (
              <MenuItem disabled={!row.writable} onClick={onSettle}>
                <ArchiveIcon aria-hidden /> Settle
              </MenuItem>
            )}
          </MenuContent>
        </Menu>
      </div>
    </SwipeRow>
  );
}
