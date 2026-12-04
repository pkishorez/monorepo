import { Router } from '@kestack/kabuki/routing';
import { NestedItem } from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Thumb, useRising } from '../../../view/shared/index.ts';
import {
  type Row as RowData,
  rowEndOf,
  videoRouteOf,
} from '../logic/shared/index.ts';

export function Row({ row }: { readonly row: RowData }) {
  const overall = useRising(`${row.key}/${row.id}`, row.overall ?? 0);
  const shown = row.overall === null ? null : overall;
  return (
    <NestedItem
      link={<Router.Link to={videoRouteOf(row)} />}
      current={row.current}
      start={
        <Thumb
          url={row.thumbnail}
          progress={row.state === 'running' ? shown : null}
          className="w-12 rounded-sm [&_svg]:size-3.5"
        />
      }
      end={
        <span
          className={
            row.state === 'failed'
              ? 'flex items-center gap-1.5 text-failed-foreground'
              : 'flex items-center gap-1.5'
          }
        >
          {row.tone !== null && <StatusDot tone={row.tone} />}
          {rowEndOf(row, shown)}
        </span>
      }
    >
      {row.title}
    </NestedItem>
  );
}
