import { RefreshCwIcon } from 'lucide-react';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { fetchedLineOf, projectOf, readOf } from '../shared/index.js';
import type { TabSchema } from '../shape.js';
import { BranchesTab } from './branches.js';
import { CompareTab } from './compare.js';
import { PullRequestsTab } from './pull-requests.js';
import type { Self } from './self.js';
import { UncommittedTab } from './uncommitted.js';

type Tab = typeof TabSchema.Type;

const TABS: ReadonlyArray<{ readonly value: Tab; readonly label: string }> = [
  { value: 'pullRequests', label: 'Pull requests' },
  { value: 'uncommitted', label: 'Uncommitted' },
  { value: 'compare', label: 'Compare' },
  { value: 'branches', label: 'Branches' },
];

export function Body(self: Self) {
  const { root, model, send } = self;
  const project = projectOf(self);
  const fetched = readOf(self, 'fetched');
  const fetching =
    fetched._tag !== 'Failure' &&
    fetchedLineOf(self, Date.now()) === 'Fetching…';
  return (
    <div {...root} className="flex flex-col gap-3 pt-1">
      <div className="flex min-h-11 items-center gap-2 text-caption text-muted-foreground">
        <span className="min-w-0 flex-1 truncate font-mono">
          {project?.path ?? ''}
        </span>
        <span className="shrink-0 tabular-nums">
          {fetchedLineOf(self, Date.now())}
        </span>
        <Button
          size="icon-sm"
          variant="quiet"
          aria-label="Fetch"
          disabled={fetching}
          onClick={() => send({ _tag: 'RefreshAsked' })}
        >
          <RefreshCwIcon aria-hidden />
        </Button>
      </div>
      {fetched._tag === 'Failure' && (
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <StaleBanner variant="failed">
              <span className="[overflow-wrap:anywhere]">
                {fetched.error.message}
              </span>
              <span className="block">This is what git has locally.</span>
            </StaleBanner>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => send({ _tag: 'RefreshAsked' })}
          >
            Retry
          </Button>
        </div>
      )}
      <Tabs
        value={model.tab}
        onValueChange={(value: string | null) => {
          const tab = TABS.find((one) => one.value === value)?.value;
          if (tab !== undefined) send({ _tag: 'TabChosen', tab });
        }}
      >
        <TabsList aria-label="What to review">
          {TABS.map(({ value, label }) => (
            <TabsTab key={value} value={value}>
              {label}
            </TabsTab>
          ))}
        </TabsList>
        <TabsPanels>
          <TabsPanel value="pullRequests">
            <PullRequestsTab {...self} />
          </TabsPanel>
          <TabsPanel value="uncommitted">
            <UncommittedTab {...self} />
          </TabsPanel>
          <TabsPanel value="compare">
            <CompareTab {...self} />
          </TabsPanel>
          <TabsPanel value="branches">
            <BranchesTab {...self} />
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </div>
  );
}
