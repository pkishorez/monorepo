import { View } from '@kestack/kabuki/react';
import type { ViewProps } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  DownloadIcon,
  ExternalLinkIcon,
  PauseIcon,
  PlayIcon,
  ShieldCheckIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { Pages, SIZES, SPEEDS } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CARD, Empty, Feature, Hint, Section } from './shared/index.ts';

type Self = ViewProps<typeof Pages.DownloadsLive>;
type Download = Self['model']['downloads'][number];

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const SPEED_LABEL: Record<(typeof SPEEDS)[number], string> = {
  0: 'Full speed',
  2000: '2 Mbit/s',
  8000: '8 Mbit/s',
};

function Row({
  download,
  src,
  check,
  send,
}: {
  readonly download: Download;
  readonly src: string | undefined;
  readonly check: Self['model']['checks'][string] | undefined;
  readonly send: Self['send'];
}) {
  const { id, title, state, received, total, error } = download;
  const share = total ? Math.min(1, received / total) : null;
  const open = state === 'queued' || state === 'running' || state === 'paused';
  return (
    <li className={cn(CARD, 'space-y-3')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-control font-medium">{title}</span>
        <Badge
          variant={
            state === 'done'
              ? 'primary'
              : state === 'failed'
                ? 'destructive'
                : 'outline'
          }
        >
          {state}
        </Badge>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-300 ease-out"
          style={{
            width: `${share === null ? (state === 'done' ? 100 : 0) : share * 100}%`,
          }}
        />
      </div>
      <Hint className="flex gap-2 tabular-nums">
        <span>
          {megabytes(received)}
          {total !== null && ` of ${megabytes(total)}`}
          {error !== null && (
            <span className="text-destructive"> · {error}</span>
          )}
        </span>
        <span className="ml-auto truncate font-mono">{id}</span>
      </Hint>
      <div className="-mx-1 flex flex-wrap items-center gap-1">
        {(state === 'queued' || state === 'running') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => send({ _tag: 'Paused', id })}
          >
            <PauseIcon aria-hidden /> Pause
          </Button>
        )}
        {(state === 'paused' || state === 'failed') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => send({ _tag: 'Resumed', id })}
          >
            <PlayIcon aria-hidden /> Resume
          </Button>
        )}
        {open && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => send({ _tag: 'Cancelled', id })}
          >
            <XIcon aria-hidden /> Cancel
          </Button>
        )}
        {src !== undefined && (
          <>
            <Button
              variant="ghost"
              size="sm"
              render={<a href={src} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon aria-hidden /> Open
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={check?._tag === 'Checking'}
              onClick={() => send({ _tag: 'Checked', id })}
            >
              {check?._tag === 'Checking' ? (
                <Spinner />
              ) : (
                <ShieldCheckIcon aria-hidden />
              )}{' '}
              Check
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => send({ _tag: 'Removed', id })}
        >
          <Trash2Icon aria-hidden /> Remove
        </Button>
        {check?._tag === 'Matched' && (
          <Hint role="status" className="w-full px-1">
            Size and SHA-256 match{' '}
            <span className="font-mono">{check.sha256.slice(0, 16)}…</span>
          </Hint>
        )}
        {check?._tag === 'Mismatched' && (
          <Hint role="status" tone="error" className="w-full px-1">
            {check.reason}
          </Hint>
        )}
      </div>
    </li>
  );
}

export const DownloadsView = View.make(
  Pages.DownloadsLive,
  ({ root, model, send }) => (
    <Feature
      title="Downloads"
      subtitle="Big files that finish with the app closed."
      support={model.support}
      doc={DOCS.downloads}
    >
      <div {...root} className="space-y-8">
        <Section title="New download">
          <div className={cn(CARD, 'flex flex-wrap items-center gap-3')}>
            <SegmentedControl
              aria-label="Size"
              size="sm"
              value={String(model.size)}
              onValueChange={(value) =>
                send({
                  _tag: 'SizePicked',
                  size: Number(value) as (typeof SIZES)[number],
                })
              }
            >
              {SIZES.map((size) => (
                <SegmentedControlItem key={size} value={String(size)}>
                  {size} MB
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <SegmentedControl
              aria-label="Speed"
              size="sm"
              value={String(model.kbps)}
              onValueChange={(value) =>
                send({
                  _tag: 'SpeedPicked',
                  kbps: Number(value) as (typeof SPEEDS)[number],
                })
              }
            >
              {SPEEDS.map((kbps) => (
                <SegmentedControlItem key={kbps} value={String(kbps)}>
                  {SPEED_LABEL[kbps]}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <Button
              className="w-full sm:ml-auto sm:w-auto"
              onClick={() => send({ _tag: 'Started' })}
            >
              <DownloadIcon aria-hidden /> Start
            </Button>
            {model.refused !== null && (
              <Hint role="alert" tone="error" className="w-full">
                {model.refused}
              </Hint>
            )}
          </div>
        </Section>
        <Section title="Downloads">
          {model.downloads.length === 0 ? (
            <Empty>Nothing downloaded yet.</Empty>
          ) : (
            <ul className="space-y-3">
              {model.downloads.map((download) => (
                <Row
                  key={download.id}
                  download={download}
                  src={model.srcs[download.id]}
                  check={model.checks[download.id]}
                  send={send}
                />
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Feature>
  ),
);
