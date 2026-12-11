import { Button } from '@kestack/web-platform/ui/components/button';
import { isTrimming, type Shown } from '../../../logic/shared/index.ts';
import { percent, workOf } from '../../../view/shared/index.ts';
import type { Self } from './props.ts';

const wrongWith = ({ kind, state, error, edit }: Shown) => {
  if (kind === 'bookmark' && error !== null) return error;
  if (state === 'failed')
    return (
      error ??
      (kind === 'video'
        ? 'It couldn’t be downloaded.'
        : 'Its page couldn’t be read.')
    );
  if (edit?.state === 'failed')
    return edit.error ?? 'It couldn’t be got ready.';
  if (edit?.state !== 'ready') return null;
  return edit.error === null
    ? edit.missing
    : `It couldn’t be cut again. ${edit.error}`;
};

export function Status({ self }: { readonly self: Self }) {
  const { item } = self.props;
  if (!item.online) return null;
  const wrong = wrongWith(item);
  const work = workOf(item);
  if (work !== null)
    return (
      <div className="flex min-h-9 items-center gap-3">
        <p
          role="status"
          className="shrink-0 text-caption text-muted-foreground tabular-nums"
        >
          {work.name}
          {work.done > 0 && ` ${percent(work.done)}`}
        </p>
        <span
          aria-hidden
          className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <span
            className="block h-full origin-left rounded-full bg-foreground transition-transform duration-200 ease-linear"
            style={{ transform: `scaleX(${work.done})` }}
          />
        </span>
        {isTrimming(item) && item.state === 'ready' && (
          <Button
            variant="quiet"
            size="sm"
            flush="end"
            onClick={() => self.send({ _tag: 'ShortenStopped' })}
          >
            Stop
          </Button>
        )}
      </div>
    );
  if (wrong === null) return null;
  return (
    <div className="flex min-h-9 items-center justify-between gap-3">
      <p
        role="alert"
        className="line-clamp-3 min-w-0 text-caption text-pretty text-destructive"
      >
        {wrong}
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="shrink-0"
        onClick={() => self.send({ _tag: 'RetryPressed' })}
      >
        Try again
      </Button>
    </div>
  );
}
