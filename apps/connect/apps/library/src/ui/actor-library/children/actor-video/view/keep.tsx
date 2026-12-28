import { CheckIcon, DownloadIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { megabytes, percent } from '../../../shared/index.ts';
import { fileShown, keptNow } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';

const downloading = ({
  done,
  total,
}: {
  readonly done: number;
  readonly total: number | null;
}) =>
  total === null || total === 0
    ? 'Downloading'
    : `Downloading ${percent(done / total)}%`;

export function Keep(self: ViewPropsOf<typeof VideoShape>) {
  const {
    props: { computer },
    send,
  } = self;
  const file = fileShown(self);
  const kept = keptNow(self);
  if (file === null) return null;
  if (kept?._tag === 'Kept')
    return (
      <Button variant="secondary" onClick={() => send({ _tag: 'ForgetAsked' })}>
        <CheckIcon aria-hidden className="text-success" /> Remove from this
        device
      </Button>
    );
  if (kept?._tag === 'Waiting' || kept?._tag === 'Downloading')
    return (
      <Button
        variant="secondary"
        aria-label="Stop keeping it on this device"
        className="tabular-nums"
        onClick={() => send({ _tag: 'ForgetAsked' })}
      >
        <XIcon aria-hidden />
        {kept._tag === 'Waiting' ? 'Waiting to download' : downloading(kept)}
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        aria-label={`Keep on this device, ${megabytes(file.size)}`}
        disabled={!computer.reachable}
        onClick={() => send({ _tag: 'KeepAsked' })}
      >
        <DownloadIcon aria-hidden /> Keep on this device
        <span className="text-muted-foreground tabular-nums">
          {megabytes(file.size)}
        </span>
      </Button>
      {kept?._tag === 'Failed' && (
        <p role="alert" className="text-label font-normal text-destructive">
          It wasn’t kept: {kept.why}.
        </p>
      )}
    </div>
  );
}
