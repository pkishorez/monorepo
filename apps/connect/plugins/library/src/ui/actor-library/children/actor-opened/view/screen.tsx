import { DownloadIcon, GlobeIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { Link } from '@kestack/connect-plugin/ui';
import { Poster, workOf } from '../../../view/shared/index.ts';
import { playingOf, srcOf, unplayableOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import type { Player } from './use-player.ts';

function OnTheWeb({ url }: { readonly url: string }) {
  return (
    <Button variant="secondary" size="sm" render={<Link href={url} />}>
      <GlobeIcon aria-hidden /> Watch on the web
    </Button>
  );
}

function Says({
  text,
  children,
}: {
  readonly text: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
      <p className="max-w-72 text-label text-balance">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}

function Cover({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const unplayable = unplayableOf(self);
  const opens = playingOf(self) !== null && !unplayable;
  const says = unplayable
    ? 'This video can’t play here right now.'
    : opens
      ? null
      : item.want === 'summary'
        ? 'Only its summary is kept.'
        : !item.online
          ? `The video is on ${item.computerName}, which is away.`
          : item.state === 'failed'
            ? 'There is no video to play yet.'
            : null;
  return (
    <>
      <Poster
        computer={item.computer}
        file={item.pictureUrl}
        className={`absolute inset-0 size-full object-cover ${says === null ? 'opacity-60' : 'opacity-25'}`}
      />
      {says !== null && (
        <Says text={says}>
          <OnTheWeb url={item.url} />
          {item.want === 'summary' && item.online && workOf(item) === null && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => self.send({ _tag: 'WantAsked', want: 'ready' })}
            >
              <DownloadIcon aria-hidden /> Get the video
            </Button>
          )}
        </Says>
      )}
      {opens && (
        <div className="absolute inset-0 grid place-items-center">
          <Spinner aria-label="Opening the video" />
        </div>
      )}
    </>
  );
}

export function Screen({
  self,
  player,
}: {
  readonly self: Self;
  readonly player: Player;
}) {
  const src = srcOf(self);
  const [shown, show] = useState<string | null>(null);
  const { item } = self.props;
  return (
    <div className="relative overflow-hidden bg-black text-white">
      {(src === null || src !== shown) && <Cover self={self} />}
      {src !== null && (
        <video
          key={src}
          ref={player.video}
          src={src}
          controls={!self.props.minimized}
          playsInline
          preload="metadata"
          aria-label={item.title}
          {...player.on}
          onLoadedMetadata={() => {
            show(src);
            player.on.onLoadedMetadata();
          }}
          onError={() => {
            show(src);
            const copy = playingOf(self)?.copy ?? null;
            if (copy !== null) self.send({ _tag: 'CopyBroken', key: copy });
          }}
          className={`absolute inset-0 size-full ${src === shown ? '' : 'opacity-0'}`}
        />
      )}
    </div>
  );
}
