import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { cn } from '@kestack/web-platform/ui/foundations';
import { initialOf, router } from '../../../logic/shared/index.ts';
import {
  Chevron,
  Failure,
  Item,
  List,
  PRESS_CLASS,
  ROW_CLASS,
  RowsSkeleton,
  SavedBanner,
  Section,
  SignedOut,
} from '../../../view/shared/index.ts';
import { InstanceChip } from './chip.tsx';
import { AvatarLink, PluginGlyph } from './glyph.tsx';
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
    <StackScreen
      start={
        <span className="pl-3 text-[17px] leading-[22px] font-semibold">
          Connect
        </span>
      }
      end={
        screen === 'Unknown' ? null : <AvatarLink initial={initialOf(saved)} />
      }
    >
      {screen !== 'SignedOut' && screen !== 'Unknown' && (
        <SavedBanner
          saved={saved}
          onRetry={() => self.send({ _tag: 'Retried' })}
        />
      )}
      {screen === 'Unknown' || screen === 'Loading' ? (
        <div className="pt-4">
          <RowsSkeleton rows={4} />
        </div>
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
    </StackScreen>
  );
}

function Listed(self: ViewPropsOf<typeof HomeShape>) {
  const saved = savedOf(self);
  return (
    <>
      <Section title="Plugins">
        <List label="Plugins">
          {pluginRowsOf(self).map((row) => (
            <Item key={row.plugin}>
              <Router.Link
                to={router.Plugin({ plugin: row.plugin })}
                className={cn(ROW_CLASS, PRESS_CLASS)}
              >
                <PluginGlyph plugin={row.plugin} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-label">{row.title}</span>
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {row.summary}
                    {row.starting !== null && ` · ${row.starting}`}
                    {row.failed !== null && (
                      <>
                        {' · '}
                        <Failure>{row.failed}</Failure>
                      </>
                    )}
                  </span>
                </span>
                <Chevron />
              </Router.Link>
            </Item>
          ))}
        </List>
      </Section>
      <Section title="Computers">
        <List label="Computers">
          {computerRowsOf(self).map(({ computer, online, failure }) => (
            <Item key={computer.id}>
              <Router.Link
                to={router.Computer({ id: computer.id })}
                className={cn(ROW_CLASS, PRESS_CLASS, 'items-start')}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 truncate text-label">
                      {computer.name}
                    </span>
                    {computer.outdated && (
                      <Badge variant="outline">Outdated</Badge>
                    )}
                    <span className="ml-auto flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
                      <StatusDot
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
                  {computer.instances.length > 0 && (
                    <span className="flex flex-wrap gap-x-3.5 gap-y-0.5">
                      {computer.instances.map((instance) => (
                        <InstanceChip
                          key={`${instance.plugin}/${instance.name}`}
                          instance={instance}
                          stale={!online || !saved.live}
                        />
                      ))}
                    </span>
                  )}
                  {failure !== null && (
                    <Failure className="line-clamp-2">{failure}</Failure>
                  )}
                </span>
                <span className="flex h-5 items-center">
                  <Chevron />
                </span>
              </Router.Link>
            </Item>
          ))}
        </List>
      </Section>
    </>
  );
}
