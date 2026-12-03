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
import { ListDot } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { pluginRouteOf } from '../../../logic/shared/index.ts';
import {
  adviceOf,
  cardOf,
  opensUi,
  savedOf,
  sentenceOf,
  type StatusShape,
  titleOf,
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof StatusShape>;

export function Card(self: Self) {
  const { model, send } = self;
  const card = cardOf(self)!;
  const { shown, computer, state, asking } = card;
  const live = savedOf(self).live;
  const ask = (action: 'Restart' | 'Stop' | 'Start') => () =>
    send({ _tag: 'Asked', action });
  const failed = state === 'Failed';
  const pressed = (action: 'Restart' | 'Stop' | 'Start', icon: ReactNode) =>
    asking === action ? <Spinner aria-hidden /> : icon;

  const line: ReactNode =
    state === 'Unknown' ? (
      <>
        Last known {shown._tag}, <Freshness at={computer.lastSeen} />.
      </>
    ) : shown._tag === 'Failed' ? (
      <>
        <b className="font-semibold text-foreground">{sentenceOf(shown.why)}</b>{' '}
        {adviceOf(shown.why, computer.name)} It stays stopped until you restart
        it or a new Release arrives.
      </>
    ) : (
      card.note
    );

  const action: ReactNode =
    state === 'Failed' ? (
      <Button disabled={!card.canRestartFailed} onClick={ask('Restart')}>
        {pressed('Restart', <RotateCwIcon aria-hidden />)}
        Restart
      </Button>
    ) : state === 'Stopped' ? (
      <Button disabled={!card.canSwitch} onClick={ask('Start')}>
        {pressed('Start', <PlayIcon aria-hidden />)}
        Start
      </Button>
    ) : (state === 'Running' || state === 'Starting') && opensUi(self) ? (
      <Button
        {...(state === 'Running'
          ? {
              render: (
                <Router.Link to={pluginRouteOf({ plugin: model.plugin })} />
              ),
            }
          : { disabled: true })}
      >
        Open {titleOf(self)}
        <ArrowUpRightIcon aria-hidden />
      </Button>
    ) : null;

  return (
    <>
      <section
        aria-label="Status"
        className={cn(
          'mt-6 flex flex-col gap-4 rounded-2xl p-4 ring-1 ring-border ring-inset @md/page:flex-row @md/page:items-start',
          failed && 'bg-failed-surface ring-failed-border',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p
            aria-live="polite"
            className={cn(
              'flex gap-2.5 text-body font-semibold',
              failed && 'text-failed-foreground',
            )}
          >
            <ListDot line="body" tone={card.tone} size="large" stale={!live} />
            {card.word}
          </p>
          <p
            className={cn(
              'text-caption text-pretty text-muted-foreground',
              !failed && 'truncate',
            )}
          >
            {line}
          </p>
        </div>
        {action && (
          <div className="flex shrink-0 flex-col gap-2 @md/page:items-end">
            {action}
          </div>
        )}
      </section>
      {card.controls && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            disabled={!card.canRestart}
            onClick={ask('Restart')}
          >
            {pressed('Restart', <RotateCwIcon aria-hidden />)}
            Restart
          </Button>
          <Button
            variant="secondary"
            disabled={!card.canSwitch}
            onClick={ask(card.running ? 'Stop' : 'Start')}
          >
            {card.running
              ? pressed('Stop', <SquareIcon aria-hidden />)
              : pressed('Start', <PlayIcon aria-hidden />)}
            {card.running ? 'Stop' : 'Start'}
          </Button>
        </div>
      )}
      {card.why && (
        <div className="mt-2">
          <Why>{card.why}</Why>
        </div>
      )}
      {model.failed !== null && model.failed.action !== 'Delete' && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-3 rounded-xl bg-failed-surface px-3 py-2.5 text-caption text-failed-foreground ring-1 ring-failed-border ring-inset"
        >
          <p className="flex-1">
            Couldn’t {model.failed.action.toLowerCase()} it:{' '}
            {failureWords(model.failed.reason)}
          </p>
          <Button
            variant="surface"
            size="xs"
            onClick={() => send({ _tag: 'FailureSeen' })}
          >
            Dismiss
          </Button>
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
