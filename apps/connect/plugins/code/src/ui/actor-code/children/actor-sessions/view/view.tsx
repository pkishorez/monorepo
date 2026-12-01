import { Fragment } from 'react';
import { ListTreeIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  NestedGroup,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { GROUP_BYS, type GroupBy } from '../../../logic/shared/index.ts';
import {
  groupByOf,
  groupsOf,
  isListing,
  metaOf,
  rowsOf,
  type SessionsShape,
  type Tab,
  unlistedOf,
} from '../logic/shared/index.ts';
import { SessionRow } from './row.tsx';
import { useSeen } from './seen.ts';

type BodyProps = ViewPropsOf<typeof SessionsShape>;

const GROUP_NAMES: Readonly<Record<GroupBy, string>> = {
  none: 'None',
  computer: 'Computer',
  project: 'Project',
};

const isGroupBy = (value: unknown): value is GroupBy =>
  GROUP_BYS.some((each) => each === value);

export function Body(self: BodyProps) {
  const { model, send } = self;
  const settled = model.tab === 'settled';
  const groupBy = groupByOf(self);
  const rows = rowsOf(self);
  const seen = useSeen((seenRows) =>
    send({ _tag: 'RowsSeen', rows: [...seenRows] }),
  );
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 px-2 pt-1 pb-2">
        <SegmentedControl<Tab>
          size="sm"
          aria-label="Which Sessions"
          value={model.tab}
          onValueChange={(tab) => {
            if (tab !== null) send({ _tag: 'TabPicked', tab });
          }}
          className="flex-1"
        >
          <SegmentedControlItem value="active">Active</SegmentedControlItem>
          <SegmentedControlItem value="settled">Settled</SegmentedControlItem>
        </SegmentedControl>
        <Menu>
          <MenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Group by: ${GROUP_NAMES[groupBy]}`}
              />
            }
          >
            <ListTreeIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuRadioGroup
              value={groupBy}
              onValueChange={(value) => {
                if (isGroupBy(value))
                  send({ _tag: 'GroupPicked', groupBy: value });
              }}
            >
              <MenuGroupLabel>Group by</MenuGroupLabel>
              {GROUP_BYS.map((each) => (
                <MenuRadioItem key={each} value={each}>
                  {GROUP_NAMES[each]}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      </div>
      {model.undo !== null && !settled && (
        <div className="flex items-center gap-2 px-2">
          <p className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
            Settled {model.undo.title}
          </p>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => send({ _tag: 'UndoAsked' })}
          >
            Undo
          </Button>
        </div>
      )}
      {model.problem !== null && (
        <div className="flex items-center gap-2 px-2">
          <p
            role="alert"
            className="min-w-0 flex-1 text-caption text-pretty text-destructive"
          >
            {model.problem}
          </p>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => send({ _tag: 'ProblemDismissed' })}
          >
            Dismiss
          </Button>
        </div>
      )}
      {unlistedOf(self).map((line) => (
        <NestedNote key={line}>{line}</NestedNote>
      ))}
      {isListing(self) ? (
        <div aria-hidden className="flex flex-col gap-3 px-2 py-2">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3.5 w-3/5" />
        </div>
      ) : rows.length === 0 ? (
        <NestedNote>
          {settled
            ? 'No Settled Sessions.'
            : 'No Sessions yet. Start one with New session.'}
        </NestedNote>
      ) : (
        groupsOf(rows, groupBy).map((group) => {
          const drawn = group.rows.map((row) => (
            <SessionRow
              key={`${row.key}/${row.id}`}
              row={row}
              meta={metaOf(row, groupBy)}
              settled={settled}
              seen={seen}
              onSettle={() =>
                send({ _tag: 'SettleAsked', key: row.key, session: row.id })
              }
              onUnsettle={() =>
                send({ _tag: 'UnsettleAsked', key: row.key, session: row.id })
              }
            />
          ));
          return group.title === null ? (
            <Fragment key={group.id}>{drawn}</Fragment>
          ) : (
            <NestedGroup key={group.id} title={group.title}>
              {drawn}
            </NestedGroup>
          );
        })
      )}
    </div>
  );
}
