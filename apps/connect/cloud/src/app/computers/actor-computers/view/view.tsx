import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { router } from '../../../logic/shared/index.ts';
import {
  Failure,
  RowsSkeleton,
  SavedBanner,
} from '../../../view/shared/index.ts';
import { NoComputer } from './no-computer.tsx';
import {
  computerRowsOf,
  savedOf,
  screenOf,
  type ComputersShape,
} from '../logic/shared/index.ts';

export function Body(self: ViewPropsOf<typeof ComputersShape>) {
  const saved = savedOf(self);
  const screen = screenOf(saved);
  return (
    <Page title="Computers">
      {screen !== 'Unknown' && (
        <SavedBanner
          saved={saved}
          onRetry={() => self.send({ _tag: 'Retried' })}
        />
      )}
      {screen === 'Unknown' || screen === 'Loading' ? (
        <RowsSkeleton rows={4} />
      ) : screen === 'NothingSaved' ? (
        <p className="pt-6 text-body text-muted-foreground">
          Nothing is saved on this phone yet. Your Computers show here once
          you’re online.
        </p>
      ) : screen === 'NoComputer' ? (
        <NoComputer />
      ) : (
        <Listed {...self} />
      )}
    </Page>
  );
}

function Listed(self: ViewPropsOf<typeof ComputersShape>) {
  const saved = savedOf(self);
  return (
    <ListSection title="Computers">
      <List aria-label="Computers">
        {computerRowsOf(self).map(
          ({ computer, online, counts, failed, failure }) => (
            <ListItem key={computer.id}>
              <Router.Link
                to={router.Computer({ id: computer.id })}
                {...ROW_DATA}
                className={rowClass({ lines: 2 })}
              >
                <ListText>
                  <span className="flex items-baseline gap-2">
                    <ListTitle>{computer.name}</ListTitle>
                    {computer.outdated && (
                      <Badge variant="outline">Outdated</Badge>
                    )}
                    <span className="ml-auto flex shrink-0 items-baseline gap-1.5 text-caption text-muted-foreground">
                      <ListDot
                        line="caption"
                        tone={online ? 'ready' : 'idle'}
                        stale={!saved.live}
                      />
                      {online && saved.live ? (
                        'Online'
                      ) : online && saved.savedAt !== null ? (
                        <span>
                          Online <Freshness at={saved.savedAt} />
                        </span>
                      ) : (
                        <span>
                          Seen <Freshness at={computer.lastSeen} />
                        </span>
                      )}
                    </span>
                  </span>
                  <ListCaption>
                    {counts}
                    {failed !== null && (
                      <>
                        {counts === '' ? '' : ' · '}
                        <Failure>{failed}</Failure>
                      </>
                    )}
                  </ListCaption>
                  {failure !== null && (
                    <Failure className="line-clamp-2">{failure}</Failure>
                  )}
                </ListText>
                <ListChevron />
              </Router.Link>
            </ListItem>
          ),
        )}
      </List>
    </ListSection>
  );
}
