import { View } from '@kestack/kabuki/react';
import type { ViewProps } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  CircleCheckIcon,
  CircleDashedIcon,
  CircleXIcon,
  PlayIcon,
} from 'lucide-react';
import { CASE_NAMES, Pages } from '../../shared/pages/index.ts';
import { PageIntro } from '../components/index.ts';

/*
 * The suite, one row per case with its outcome, and the run's id and
 * whether its report reached the API Worker. The root carries
 * `data-self-test` (idle, running, passed, failed), for a script driving
 * an emulator to read.
 */

type Self = ViewProps<typeof Pages.SelfTestLive>;
type Outcome = Self['model']['outcomes'][number];

function Mark({ outcome }: { readonly outcome: Outcome }) {
  switch (outcome._tag) {
    case 'Waiting':
      return (
        <CircleDashedIcon
          aria-label="Waiting"
          className="size-4 text-muted-foreground"
        />
      );
    case 'Running':
      return <Spinner aria-label="Running" />;
    case 'Passed':
      return (
        <CircleCheckIcon aria-label="Passed" className="size-4 text-positive" />
      );
    case 'Failed':
      return (
        <CircleXIcon aria-label="Failed" className="size-4 text-destructive" />
      );
  }
}

const verdictOf = ({ _tag, model }: Pick<Self, '_tag' | 'model'>) =>
  _tag === 'Idle'
    ? 'idle'
    : _tag === 'Running'
      ? 'running'
      : model.outcomes.every((outcome) => outcome._tag === 'Passed')
        ? 'passed'
        : 'failed';

export const SelfTestView = View.make(
  Pages.SelfTestLive,
  ({ root, _tag, model, send }) => {
    const verdict = verdictOf({ _tag, model });
    const passed = model.outcomes.filter(
      (outcome) => outcome._tag === 'Passed',
    ).length;
    return (
      <div {...root} data-self-test={verdict} className="space-y-8">
        <PageIntro title="Self-test">
          Every promise of the two services, checked on this device against the
          real API Worker, and the run reported back. Open{' '}
          <code className="font-mono text-sm">
            /self-test?auto=1&amp;run=ID
          </code>{' '}
          to start it at once.
        </PageIntro>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            disabled={_tag === 'Running'}
            onClick={() => send({ _tag: 'Started' })}
          >
            {_tag === 'Running' ? <Spinner /> : <PlayIcon aria-hidden />}{' '}
            {_tag === 'Idle' ? 'Run' : 'Run again'}
          </Button>
          {model.runId !== null && (
            <span className="font-mono text-xs text-muted-foreground">
              {model.runId}
            </span>
          )}
          {_tag !== 'Idle' && (
            <span role="status" className="text-sm tabular-nums">
              {passed} of {CASE_NAMES.length} passed
              {model.reported._tag === 'Sent' && ' · reported'}
              {model.reported._tag === 'Unreported' && (
                <span className="text-destructive">
                  {' '}
                  · not reported: {model.reported.reason}
                </span>
              )}
            </span>
          )}
        </div>
        <ol className="divide-y divide-border rounded-xl border border-border">
          {CASE_NAMES.map((name, index) => {
            const outcome = model.outcomes[index] ?? {
              _tag: 'Waiting' as const,
            };
            return (
              <li
                key={name}
                className="flex items-start gap-3 p-4"
                data-case={outcome._tag.toLowerCase()}
              >
                <span className="mt-0.5 shrink-0">
                  <Mark outcome={outcome} />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-medium">{name}</p>
                  {outcome._tag === 'Passed' && (
                    <p className="text-sm text-muted-foreground">
                      {outcome.detail}
                    </p>
                  )}
                  {outcome._tag === 'Failed' && (
                    <p className="text-sm break-words text-destructive">
                      {outcome.reason}
                    </p>
                  )}
                </div>
                {(outcome._tag === 'Passed' || outcome._tag === 'Failed') && (
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {(outcome.ms / 1000).toFixed(1)} s
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  },
);
