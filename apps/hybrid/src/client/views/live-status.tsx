import { View } from '@kestack/kabuki/react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { ActivityIcon, RefreshCwIcon, TimerIcon, XIcon } from 'lucide-react';
import { Pages } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { CARD, Empty, Feature, Hint, Section } from './shared/index.ts';

export const LiveStatusView = View.make(
  Pages.LiveStatusLive,
  ({ root, model, send }) => (
    <Feature
      title="Live Status"
      subtitle="Ongoing work outside the app: Dynamic Island and Lock Screen on iOS, Live Updates on Android, Desk Island on desktop, and a reactive stream on the web."
      support={model.support}
      doc={DOCS.liveStatus}
    >
      <div {...root} className="space-y-8">
        {model.support?.level === 'permission' && (
          <Section title="Permission">
            <div
              className={cn(CARD, 'flex items-center justify-between gap-3')}
            >
              <Hint>Allow notifications so Android can show live updates.</Hint>
              <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                Allow
              </Button>
            </div>
          </Section>
        )}

        <Section title="Try a live status">
          <div className={cn(CARD, 'flex flex-wrap items-center gap-2')}>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'ThreadsUpdated' })}
            >
              <ActivityIcon aria-hidden /> Active threads ({model.threadCount})
            </Button>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'ProgressStepped' })}
            >
              <RefreshCwIcon aria-hidden /> Progress ({model.jobPercent}%)
            </Button>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'TimerStarted' })}
            >
              <TimerIcon aria-hidden /> 2 min timer
            </Button>
            {model.failure !== null && (
              <Hint role="alert" tone="error" className="w-full">
                {model.failure}
              </Hint>
            )}
          </div>
        </Section>

        <Section title="Active statuses">
          {model.entries.length === 0 ? (
            <Empty>
              No active live statuses. Start a download or trigger one above,
              then minimize the app to see it on the Lock Screen or Dynamic
              Island.
            </Empty>
          ) : (
            <ul className="space-y-3">
              {model.entries.map((entry) => (
                <li key={entry.id} className={cn(CARD, 'space-y-2')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-control font-medium">
                      {entry.title}
                    </span>
                    <Badge
                      variant={
                        entry.state === 'done'
                          ? 'primary'
                          : entry.state === 'failed'
                            ? 'destructive'
                            : 'outline'
                      }
                    >
                      {entry.state}
                    </Badge>
                    <span className="ml-auto font-mono text-caption text-muted-foreground">
                      {entry.summary}
                    </span>
                  </div>
                  <Hint className="flex items-center gap-2">
                    <span>{entry.subtitle ?? entry.id}</span>
                    {entry.group !== null && (
                      <span className="font-mono">· group:{entry.group}</span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto"
                      onClick={() => send({ _tag: 'Ended', id: entry.id })}
                    >
                      <XIcon aria-hidden /> End
                    </Button>
                  </Hint>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Feature>
  ),
);
