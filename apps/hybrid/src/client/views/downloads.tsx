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
  ShieldCheckIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { Pages, SIZES, SPEEDS } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature } from '../components/index.ts';

/*
 * The size and speed of the next download, its Start button, then every
 * download the service knows, newest first: its progress, and what can
 * be done with it now.
 */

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
    <li className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{title}</span>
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
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {id}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-300 ease-out"
          style={{
            width: `${share === null ? (state === 'done' ? 100 : 0) : share * 100}%`,
          }}
        />
      </div>
      <p className="text-sm text-muted-foreground tabular-nums">
        {megabytes(received)}
        {total !== null && ` of ${megabytes(total)}`}
        {error !== null && <span className="text-destructive"> · {error}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {open && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => send({ _tag: 'Cancelled', id })}
          >
            <XIcon aria-hidden /> Cancel
          </Button>
        )}
        {src !== undefined && (
          <>
            <Button
              variant="secondary"
              size="sm"
              render={<a href={src} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon aria-hidden /> Open
            </Button>
            <Button
              variant="secondary"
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
          <span role="status" className="text-sm">
            Size and SHA-256 match{' '}
            <span className="font-mono text-xs text-muted-foreground">
              {check.sha256.slice(0, 16)}…
            </span>
          </span>
        )}
        {check?._tag === 'Mismatched' && (
          <span role="status" className="text-sm text-destructive">
            {check.reason}
          </span>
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
      subtitle="Big files that finish with the app closed"
      support={model.support}
      doc={DOCS.downloads}
    >
      <div {...root} className="space-y-8">
        <section
          aria-label="Start a download"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4"
        >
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
          <Button size="sm" onClick={() => send({ _tag: 'Started' })}>
            <DownloadIcon aria-hidden /> Start
          </Button>
          {model.refused !== null && (
            <p role="alert" className="w-full text-sm text-destructive">
              {model.refused}
            </p>
          )}
        </section>
        {model.downloads.length === 0 ? (
          <p className="text-sm text-muted-foreground">No downloads yet.</p>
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
      </div>
    </Feature>
  ),
);
