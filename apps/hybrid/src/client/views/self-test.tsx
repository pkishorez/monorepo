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
import { Card, Hint, ICONS, Screen } from '../components/index.ts';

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
      <Screen
        title="Self-test"
        subtitle="Every promise, checked on this device."
        icon={ICONS.SelfTest}
      >
        <div {...root} data-self-test={verdict} className="space-y-8">
          <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-title font-semibold tracking-tight tabular-nums">
                {_tag === 'Idle'
                  ? `${CASE_NAMES.length} checks`
                  : `${passed} of ${CASE_NAMES.length} passed`}
              </p>
              <Hint
                role="status"
                tone={
                  verdict === 'failed' || model.reported._tag === 'Unreported'
                    ? 'error'
                    : 'muted'
                }
              >
                {verdict === 'idle'
                  ? 'Ready when you are.'
                  : verdict === 'running'
                    ? 'Running…'
                    : `${verdict === 'passed' ? 'All passed' : 'Some failed'}${
                        model.reported._tag === 'Sent'
                          ? ', reported.'
                          : model.reported._tag === 'Unreported'
                            ? `, not reported: ${model.reported.reason}`
                            : '.'
                      }`}
              </Hint>
            </div>
            <Button
              disabled={_tag === 'Running'}
              onClick={() => send({ _tag: 'Started' })}
            >
              {_tag === 'Running' ? <Spinner /> : <PlayIcon aria-hidden />}{' '}
              {_tag === 'Idle' ? 'Run' : 'Run again'}
            </Button>
            {model.runId !== null && (
              <p className="w-full truncate font-mono text-caption text-muted-foreground">
                {model.runId}
              </p>
            )}
          </Card>
          <ol className="divide-y divide-border rounded-2xl bg-card shadow-card">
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
                    <p className="text-label font-medium">{name}</p>
                    {outcome._tag === 'Passed' && <Hint>{outcome.detail}</Hint>}
                    {outcome._tag === 'Failed' && (
                      <Hint tone="error" className="break-words">
                        {outcome.reason}
                      </Hint>
                    )}
                  </div>
                  {(outcome._tag === 'Passed' || outcome._tag === 'Failed') && (
                    <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                      {(outcome.ms / 1000).toFixed(1)} s
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </Screen>
    );
  },
);
