import { GitBranchIcon } from 'lucide-react';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Search } from '../../../view/shared/index.js';
import {
  branchRowsOf,
  pullRequestOfBranch,
  readOf,
  valueOf,
} from '../shared/index.js';
import type { BranchRow } from '../shared/index.js';
import type { Self } from './self.js';

type Which = 'local' | 'remote';

export function BranchesTab(self: Self) {
  const { model, send } = self;
  const read = readOf(self, 'branches');
  const rows = branchRowsOf(
    valueOf(read)?.branches ?? [],
    { hideMerged: model.hideMerged, text: model.text },
    Date.now(),
  );
  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex">
        <Search
          label="Filter branches"
          value={model.text}
          onChange={(text) => send({ _tag: 'TextChanged', text })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <SegmentedControl<Which>
          size="sm"
          aria-label="Which branches"
          value={model.remote ? 'remote' : 'local'}
          onValueChange={(which: Which | null) => {
            if (which !== null)
              send({ _tag: 'RemoteShown', shown: which === 'remote' });
          }}
        >
          <SegmentedControlItem value="local" className="flex-auto">
            Local
          </SegmentedControlItem>
          <SegmentedControlItem value="remote" className="flex-auto">
            With remote
          </SegmentedControlItem>
        </SegmentedControl>
        <label className="flex min-h-11 items-center gap-2 text-control">
          <Checkbox
            checked={model.hideMerged}
            onCheckedChange={(checked) =>
              send({ _tag: 'MergedHidden', hidden: checked === true })
            }
          />
          Hide merged
        </label>
      </div>
      {read._tag === 'Failure' && (
        <StaleBanner variant="failed">{read.error.message}</StaleBanner>
      )}
      {read._tag === 'Pending' ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty>
          <EmptyIcon>
            <GitBranchIcon />
          </EmptyIcon>
          <EmptyTitle>No branches here</EmptyTitle>
          <EmptyDescription>
            {model.text === ''
              ? 'Every branch is merged. Untick Hide merged to see them.'
              : 'No branch has that text in its name.'}
          </EmptyDescription>
        </Empty>
      ) : (
        <List aria-label="Branches">
          {rows.map((row) => (
            <Row key={row.branch.name} {...self} row={row} />
          ))}
        </List>
      )}
    </div>
  );
}

function Row(self: Self & { readonly row: BranchRow }) {
  const { send, row } = self;
  const { branch } = row;
  const pullRequest = pullRequestOfBranch(self, branch.name);
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        {row.lead !== '' && (
          <span
            aria-hidden
            className="shrink-0 font-mono text-caption whitespace-pre text-muted-foreground"
          >
            {row.lead}
          </span>
        )}
        <ListText>
          <ListTitle>
            <span className="font-mono">{branch.name}</span>
          </ListTitle>
          <span className="truncate text-caption text-muted-foreground tabular-nums">
            {row.caption}
          </span>
        </ListText>
        <span className="flex shrink-0 items-center gap-1.5 max-sm:hidden">
          {branch.worktree !== null && (
            <Badge variant="secondary">{branch.worktree.name}</Badge>
          )}
          {pullRequest !== undefined && (
            <Badge variant="outline">#{pullRequest.number}</Badge>
          )}
          {branch.merged && !branch.main && (
            <Badge variant="outline">merged</Badge>
          )}
          {row.stale && <Badge variant="outline">stale</Badge>}
        </span>
        {branch.against !== null && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              send({
                _tag: 'CompareAsked',
                base: branch.against ?? '',
                head: branch.name,
              })
            }
          >
            Compare
          </Button>
        )}
      </div>
    </ListItem>
  );
}

function Loading() {
  return (
    <div aria-busy>
      <List aria-label="Branches">
        {[0, 1, 2].map((key) => (
          <ListItem key={key}>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-1 h-3 w-56" />
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
