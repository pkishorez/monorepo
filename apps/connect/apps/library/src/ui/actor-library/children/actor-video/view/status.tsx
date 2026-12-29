import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import {
  FAILED,
  shownProgress,
  statusWords,
  toolMissing,
} from '../../../shared/index.ts';
import { ToolNotice } from '../../../view/shared/index.ts';
import { awaySays } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';

export function Status({
  props,
  model: { problem },
  send,
}: ViewPropsOf<typeof VideoShape>) {
  const { computer, video, tools } = props;
  const { status } = video;
  const away = awaySays({ props });
  const missing = away === null ? toolMissing(video, tools) : null;
  const words = statusWords(status);
  return (
    <>
      <ToastNotice
        type="error"
        title={problem === null ? null : `That didn’t work: ${problem}.`}
        onGone={() => send({ _tag: 'NoticeGone' })}
      />
      {away !== null && (
        <p
          role="status"
          className="text-label font-normal text-pretty text-muted-foreground"
        >
          {away}. Nothing can be changed until it is back.
        </p>
      )}
      {missing !== null && (
        <ToolNotice
          name={computer.name}
          seen={missing}
          onCheck={() => send({ _tag: 'CheckAsked' })}
        />
      )}
      {away === null && missing === null && status._tag === 'Failed' && (
        <section
          aria-label="What went wrong"
          className="flex flex-col gap-3 rounded-card bg-card p-4 ring-(length:--hairline) ring-border"
        >
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-control font-medium">
              <StatusDot tone="failed" />
              {FAILED[status.step]}
            </h2>
            <p className="text-label font-normal text-pretty wrap-anywhere text-muted-foreground">
              {status.why}
            </p>
          </div>
          <Button
            className="self-start"
            onClick={() => send({ _tag: 'RetryAsked' })}
          >
            Try again
          </Button>
        </section>
      )}
      {away === null &&
        missing === null &&
        status._tag !== 'Failed' &&
        words !== null && (
          <div role="status" className="flex flex-col gap-2">
            <span className="text-label tabular-nums">{words}</span>
            <Progress value={shownProgress(status)} label={words} />
          </div>
        )}
    </>
  );
}
