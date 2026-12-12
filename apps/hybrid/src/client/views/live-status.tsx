import { useEffect, useState } from 'react';
import { View } from '@kestack/kabuki/react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { cn } from '@kestack/web-platform/ui/foundations';
import { PlayIcon, SquareIcon, Trash2Icon, XIcon } from 'lucide-react';
import { LIVE_STATUS_DELAYS, Pages, SCENARIOS } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { CARD, Empty, Feature, Hint, Section } from './shared/index.ts';

const formatCountdown = (targetAt: number, now: number) => {
  const remaining = Math.max(0, Math.round((targetAt - now) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

function LiveTimer({ targetAt }: { readonly targetAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="font-mono text-caption font-semibold tabular-nums">
      {formatCountdown(targetAt, now)}
    </span>
  );
}

const barTone = (state: 'active' | 'paused' | 'done' | 'failed') => {
  if (state === 'done') return 'bg-emerald-500';
  if (state === 'failed') return 'bg-destructive';
  if (state === 'paused') return 'bg-amber-500';
  return 'bg-foreground';
};

export const LiveStatusView = View.make(
  Pages.LiveStatusLive,
  ({ root, model, send }) => {
    const activeScenario =
      model.run === null
        ? undefined
        : SCENARIOS.find((item) => item.id === model.run?.scenarioId);

    return (
      <Feature
        title="Live Status"
        subtitle="One unified Dynamic Island, Lock Screen, Android Live Update, and Desk Island surface — anchored by the app name and tinted by your active theme."
        support={model.support}
        doc={DOCS.liveStatus}
      >
        <div {...root} className="space-y-8">
          {model.support?.level === 'permission' && (
            <Section title="Permission">
              <div
                className={cn(CARD, 'flex items-center justify-between gap-3')}
              >
                <Hint>
                  Allow notifications so Android can show live updates.
                </Hint>
                <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                  Allow
                </Button>
              </div>
            </Section>
          )}

          {model.run !== null && activeScenario !== undefined && (
            <div
              role="status"
              aria-live="polite"
              className={cn(CARD, 'space-y-3 border border-border')}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <StatusDot tone="ready" />
                    <span className="truncate text-control font-semibold">
                      {activeScenario.title}
                    </span>
                  </div>
                  <p className="text-caption tabular-nums text-muted-foreground">
                    {model.run.phase === 'arming'
                      ? `Live Activity ready · minimize app now (${model.run.secondsLeft}s)`
                      : `Ticking live · ${model.run.secondsLeft}s remaining`}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => send({ _tag: 'ScenarioStopped' })}
                >
                  <SquareIcon aria-hidden /> Stop
                </Button>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-foreground transition-[width] duration-500 ease-out"
                  style={{
                    width:
                      model.run.phase === 'arming'
                        ? '8%'
                        : `${Math.min(100, Math.max(8, ((model.run.totalSeconds - model.run.secondsLeft + 1) / model.run.totalSeconds) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          <Section title="Live now">
            {model.entries.length === 0 ? (
              <Empty>
                Nothing active yet. Run any scenario below, then minimize or
                lock your phone to inspect Dynamic Island and the Lock Screen.
              </Empty>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Hint className="tabular-nums">
                    {model.entries.length === 1
                      ? '1 active entry'
                      : `${model.entries.length} active entries`}
                  </Hint>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => send({ _tag: 'ClearedAll' })}
                  >
                    <Trash2Icon aria-hidden /> Clear all
                  </Button>
                </div>
                <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card">
                  {model.entries.map((entry) => (
                    <li key={entry.id} className="space-y-2 px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-control font-medium">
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
                        {entry.kind === 'timer' &&
                        entry.timerAt !== null &&
                        entry.state === 'active' ? (
                          <LiveTimer targetAt={entry.timerAt} />
                        ) : (
                          <span className="shrink-0 font-mono text-caption font-semibold tabular-nums text-foreground">
                            {entry.summary}
                          </span>
                        )}
                      </div>

                      {(entry.progress !== null ||
                        entry.indeterminate ||
                        (entry.kind === 'progress' &&
                          entry.state === 'done')) && (
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              'h-full rounded-full transition-[width] duration-300 ease-out',
                              barTone(entry.state),
                              entry.indeterminate && 'animate-pulse',
                            )}
                            style={{
                              width: entry.indeterminate
                                ? '42%'
                                : `${(entry.state === 'done' ? 1 : (entry.progress ?? 0)) * 100}%`,
                            }}
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-caption text-muted-foreground">
                          {entry.subtitle ?? entry.id}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="-mr-2 shrink-0"
                          onClick={() => send({ _tag: 'Ended', id: entry.id })}
                        >
                          <XIcon aria-hidden /> End
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>

          <Section title="Test scenarios">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Hint>
                  Each scenario ticks live for 10s so you can minimize and
                  verify Dynamic Island, Lock Screen, and theme colors.
                </Hint>
                <SegmentedControl
                  aria-label="Start delay"
                  size="sm"
                  value={String(model.delaySeconds)}
                  onValueChange={(value) =>
                    send({
                      _tag: 'DelayPicked',
                      delaySeconds: Number(
                        value,
                      ) as (typeof LIVE_STATUS_DELAYS)[number],
                    })
                  }
                >
                  {LIVE_STATUS_DELAYS.map((seconds) => (
                    <SegmentedControlItem key={seconds} value={String(seconds)}>
                      {seconds === 0 ? 'Start now' : `${seconds}s head-start`}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
              </div>

              {model.failure !== null && (
                <Hint role="alert" tone="error">
                  {model.failure}
                </Hint>
              )}

              <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card">
                {SCENARIOS.map((scenario) => {
                  const isRunning = model.run?.scenarioId === scenario.id;
                  return (
                    <li
                      key={scenario.id}
                      className="flex items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-control font-medium">
                            {scenario.title}
                          </span>
                          <Badge variant="outline">{scenario.tag}</Badge>
                        </div>
                        <p className="text-caption text-pretty text-muted-foreground">
                          {scenario.description}
                        </p>
                      </div>
                      <Button
                        variant={isRunning ? 'secondary' : 'primary'}
                        className="shrink-0"
                        onClick={() =>
                          send(
                            isRunning
                              ? { _tag: 'ScenarioStopped' }
                              : {
                                  _tag: 'ScenarioStarted',
                                  scenarioId: scenario.id,
                                },
                          )
                        }
                      >
                        {isRunning ? (
                          <>
                            <SquareIcon aria-hidden /> Stop
                          </>
                        ) : (
                          <>
                            <PlayIcon aria-hidden /> Run
                          </>
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Section>
        </div>
      </Feature>
    );
  },
);
