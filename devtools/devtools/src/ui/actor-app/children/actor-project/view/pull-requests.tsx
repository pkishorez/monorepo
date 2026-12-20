import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  FilterChoice,
  NoPullRequests,
  PullRequestList,
  PullRequestsLoading,
  Search,
} from '../../../view/shared/index.js';
import { EMPTY } from '../../../shared/index.js';
import { accountOf, readOf, shownPullRequestsOf } from '../shared/index.js';
import type { Self } from './self.js';

export function PullRequestsTab(self: Self) {
  const { model, send } = self;
  const read = readOf(self, 'pullRequests');
  const account = accountOf(self);
  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <Search
          label="Filter pull requests"
          value={model.text}
          onChange={(text) => send({ _tag: 'TextChanged', text })}
        />
        <FilterChoice
          value={model.filter}
          onChange={(filter) => send({ _tag: 'FilterChosen', filter })}
        />
      </div>
      {read._tag === 'Failure' && (
        <StaleBanner variant="failed">{read.error.message}</StaleBanner>
      )}
      {read._tag === 'Pending' ? (
        <PullRequestsLoading />
      ) : (
        <PullRequestList
          projects={shownPullRequestsOf(self)}
          grouped={false}
          now={Date.now()}
          empty={
            model.text !== '' ? (
              <NoPullRequests title="No match">
                No pull request here has “{model.text}” in its title, number,
                author or branch.
              </NoPullRequests>
            ) : (
              <NoPullRequests title={EMPTY[model.filter].title}>
                {EMPTY[model.filter].said}
              </NoPullRequests>
            )
          }
        />
      )}
      {account !== null && (
        <p className="text-caption text-muted-foreground">
          Read from GitHub as {account}
        </p>
      )}
    </div>
  );
}
