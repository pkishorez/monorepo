import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  ArrowUpRightIcon,
  PlayIcon,
  RotateCwIcon,
  SquareIcon,
} from 'lucide-react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { router, runnerName } from '../../../logic/shared/index.ts';
import {
  adviceOf,
  cloudWhy as cloudReason,
  computerBlocked,
  computerOf,
  hashOf,
  hasUi,
  instanceOf,
  onlineOf,
  savedOf,
  sentenceOf,
  shownFor,
  type StatusShape,
  titleOf,
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof StatusShape>;

export function Card(self: Self) {
  const { model, send } = self;
  const shown = shownFor(self)!;
  const instance = instanceOf(self)!;
  const computer = computerOf(self)!;
  const saved = savedOf(self);
  const online = onlineOf(self);
  const asking = model.asking;
  const ask = (action: 'Restart' | 'Stop' | 'Start') => () =>
    send({ _tag: 'Asked', action });
  const restartWhy = computerBlocked(self)
    ? saved.online
      ? `Restart and the log need ${computer.name} online.`
      : 'You’re offline. Restart needs your Computer.'
    : null;
  const cloudWhy = cloudReason(
    self,
    instance.running ? 'Stopping it' : 'Starting it',
  );

  const head = (
    tone: Parameters<typeof StatusDot>[0]['tone'],
    word: string,
    failed = false,
  ) => (
    <p
      className={cn(
        'flex items-center gap-2.5 text-body font-semibold',
        failed && 'text-failed-foreground',
      )}
    >
      <StatusDot tone={tone} size="large" stale={!saved.live} />
      {word}
    </p>
  );

  const unknown = !online;
  const body: ReactNode = unknown ? (
    <>
      {head('idle', 'Unknown right now')}
      <p className="text-body text-muted-foreground">
        Last known {shown._tag}, <Freshness at={computer.lastSeen} />.
      </p>
    </>
  ) : shown._tag === 'Preparing' ? (
    <>
      {head('busy', 'Preparing')}
      <p className="font-mono text-caption text-muted-foreground">
        {hashOf(self) === null
          ? 'Waiting for its Computer to pick it up'
          : `Downloading Release ${hashOf(self)!.short}`}
      </p>
    </>
  ) : shown._tag === 'Starting' ? (
    <>
      {head('busy', 'Starting')}
      {shown.line !== null && (
        <p className="font-mono text-caption break-words text-foreground">
          {shown.line}
        </p>
      )}
      <p className="text-caption text-muted-foreground">
        It has a minute to be ready, or it fails and waits for you.
      </p>
    </>
  ) : shown._tag === 'Ready' ? (
    <>
      {head('ready', 'Ready')}
      <p className="text-body text-muted-foreground">
        Running under {runnerName(instance.runner)}.
      </p>
      {hasUi(self) && (
        <Button
          render={
            <Router.Link
              to={router.Plugin({
                plugin: model.plugin,
                ...(model.plugin === 'todos'
                  ? { i: `${model.computer}/${model.instance}` }
                  : {}),
              })}
            />
          }
          className="mt-1 w-full"
        >
          Open {titleOf(self)}
          <ArrowUpRightIcon aria-hidden />
        </Button>
      )}
    </>
  ) : shown._tag === 'Failed' ? (
    <>
      {head('failed', 'Failed', true)}
      <p className="text-body text-foreground">
        <b className="font-semibold">{sentenceOf(shown.why)}</b>{' '}
        {adviceOf(shown.why, computer.name)}
      </p>
      <p className="text-body text-muted-foreground">
        It stays stopped until you restart it or a new Release arrives.
      </p>
      <Button
        disabled={restartWhy !== null || asking !== null}
        onClick={ask('Restart')}
        className="mt-1 w-full"
      >
        <RotateCwIcon aria-hidden />
        {asking === 'Restart' ? 'Restarting…' : 'Restart'}
      </Button>
      {restartWhy && <Why>{restartWhy}</Why>}
    </>
  ) : (
    <>
      {head('idle', 'Stopped')}
      <p className="text-body text-muted-foreground">
        You stopped it. Its data is kept.
      </p>
      <Button
        disabled={cloudWhy !== null || asking !== null}
        onClick={ask('Start')}
        className="mt-1 w-full"
      >
        <PlayIcon aria-hidden />
        {asking === 'Start' ? 'Starting…' : 'Start'}
      </Button>
      {cloudWhy && <Why>{cloudWhy}</Why>}
    </>
  );

  const runs =
    !unknown &&
    (shown._tag === 'Ready' ||
      shown._tag === 'Starting' ||
      shown._tag === 'Preparing');
  return (
    <>
      <section
        aria-label="Status"
        className={cn(
          'mt-6 flex flex-col gap-3 rounded-3xl p-4 ring-1 ring-border ring-inset',
          !unknown &&
            shown._tag === 'Failed' &&
            'bg-failed-surface ring-failed-border',
        )}
      >
        {body}
      </section>
      {unknown && (
        <div className="mt-3 flex flex-col gap-2">
          <Button
            variant="secondary"
            disabled={cloudWhy !== null || asking !== null}
            onClick={ask(instance.running ? 'Stop' : 'Start')}
          >
            {instance.running ? (
              <SquareIcon aria-hidden />
            ) : (
              <PlayIcon aria-hidden />
            )}
            {instance.running
              ? asking === 'Stop'
                ? 'Stopping…'
                : 'Stop'
              : asking === 'Start'
                ? 'Starting…'
                : 'Start'}
          </Button>
          <Why>{cloudWhy ?? `It applies when ${computer.name} is back.`}</Why>
        </div>
      )}
      {runs && (
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex gap-2">
            {shown._tag === 'Ready' && (
              <Button
                variant="secondary"
                disabled={restartWhy !== null || asking !== null}
                onClick={ask('Restart')}
                className="flex-1"
              >
                <RotateCwIcon aria-hidden />
                {asking === 'Restart' ? 'Restarting…' : 'Restart'}
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={cloudWhy !== null || asking !== null}
              onClick={ask('Stop')}
              className="flex-1"
            >
              <SquareIcon aria-hidden />
              {asking === 'Stop' ? 'Stopping…' : 'Stop'}
            </Button>
          </div>
          {(cloudWhy ?? (shown._tag === 'Ready' ? restartWhy : null)) && (
            <Why>{cloudWhy ?? restartWhy}</Why>
          )}
        </div>
      )}
      {model.failed !== null && model.failed.action !== 'Delete' && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-3 rounded-xl bg-failed-surface px-3 py-2.5 text-caption text-failed-foreground ring-1 ring-failed-border ring-inset"
        >
          <p className="flex-1">
            Couldn’t {model.failed.action.toLowerCase()} it:{' '}
            {failureWords(model.failed.reason)}
          </p>
          <button
            type="button"
            onClick={() => send({ _tag: 'FailureSeen' })}
            className="relative font-medium text-foreground after:absolute after:-inset-3 after:content-['']"
          >
            Dismiss
          </button>
        </div>
      )}
    </>
  );
}

function Why({ children }: { readonly children: ReactNode }) {
  return (
    <p className="text-center text-caption text-pretty text-muted-foreground">
      {children}
    </p>
  );
}

export const failureWords = (reason: string) => {
  switch (reason) {
    case 'InstanceNotFound':
    case 'NoSuchInstance':
      return 'its Computer no longer has it.';
    case 'ConnectionNotFound':
      return 'its Computer is no longer yours.';
    case 'TimeoutError':
    case 'Unreachable':
      return 'its Computer didn’t answer.';
    default:
      return 'Connect Cloud didn’t answer. Try again once you’re online.';
  }
};
