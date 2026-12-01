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
import { pluginRoute, router } from '../../../logic/shared/index.ts';
import {
  Failure,
  RowsSkeleton,
  SavedBanner,
  SignedOut,
} from '../../../view/shared/index.ts';
import { PluginGlyph } from './glyph.tsx';
import { NoComputer } from './no-computer.tsx';
import {
  computerRowsOf,
  pluginRowsOf,
  savedOf,
  screenOf,
  type HomeShape,
} from '../logic/shared/index.ts';

export function Body(self: ViewPropsOf<typeof HomeShape>) {
  const saved = savedOf(self);
  const screen = screenOf(saved);
  return (
    <Page title="Home">
      <div className="flex flex-col gap-2 pt-4 pb-2">
        <h2 className="text-screen text-balance">Welcome to Connect</h2>
        <p className="max-w-prose text-body text-pretty text-muted-foreground">
          Connect runs Plugins on your own Computers and lets you use them from
          here, online or off. Open the sidebar to pick a Computer or a Plugin.
        </p>
      </div>
      {screen !== 'SignedOut' && screen !== 'Unknown' && (
        <SavedBanner
          saved={saved}
          onRetry={() => self.send({ _tag: 'Retried' })}
        />
      )}
      {screen === 'Unknown' || screen === 'Loading' ? (
        <RowsSkeleton rows={4} />
      ) : screen === 'SignedOut' ? (
        <SignedOut />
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

function Listed(self: ViewPropsOf<typeof HomeShape>) {
  const saved = savedOf(self);
  return (
    <>
      <ListSection title="Plugins">
        <List aria-label="Plugins">
          {pluginRowsOf(self).map((row) => (
            <ListItem key={row.plugin} divider="glyph">
              <Router.Link
                to={pluginRoute(row.plugin)}
                {...ROW_DATA}
                className={rowClass({ lines: 2 })}
              >
                <PluginGlyph plugin={row.plugin} />
                <ListText>
                  <ListTitle>{row.title}</ListTitle>
                  <ListCaption>
                    {row.summary}
                    {row.starting !== null && ` · ${row.starting}`}
                    {row.failed !== null && (
                      <>
                        {' · '}
                        <Failure>{row.failed}</Failure>
                      </>
                    )}
                  </ListCaption>
                </ListText>
                <ListChevron />
              </Router.Link>
            </ListItem>
          ))}
        </List>
      </ListSection>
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
    </>
  );
}
