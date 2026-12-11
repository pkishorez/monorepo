import { GlobeIcon, RotateCwIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Shown } from '../../../logic/shared/index.ts';
import { openProps, percent, workOf } from '../../../view/shared/index.ts';
import { playingOf, srcOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import type { Player } from './use-player.ts';

function Cover({
  item,
  children,
}: {
  readonly item: Shown;
  readonly children: ReactNode;
}) {
  return (
    <>
      {item.picture !== null && (
        <img
          src={item.picture}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-cover opacity-30 grayscale"
        />
      )}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
        {children}
      </div>
    </>
  );
}

function OnTheWeb({ url }: { readonly url: string }) {
  return (
    <Button variant="secondary" render={<a {...openProps(url)} />}>
      <GlobeIcon aria-hidden /> Watch on the web
    </Button>
  );
}

function NotPlaying({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const work = workOf(item);
  if (!item.online)
    return (
      <Cover item={item}>
        <p className="max-w-64 text-label text-pretty">
          The file is on {item.computerName}, which is away.
        </p>
        <OnTheWeb url={item.url} />
      </Cover>
    );
  if (item.state === 'failed')
    return (
      <Cover item={item}>
        <p
          role="alert"
          className="line-clamp-3 max-w-72 text-label text-pretty"
        >
          {item.error ?? 'It couldn’t be downloaded.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            onClick={() => self.send({ _tag: 'RetryPressed' })}
          >
            <RotateCwIcon aria-hidden /> Try again
          </Button>
          <OnTheWeb url={item.url} />
        </div>
      </Cover>
    );
  if (work === null)
    return (
      <Cover item={item}>
        <Spinner aria-label="Opening the video" />
      </Cover>
    );
  return (
    <Cover item={item}>
      <div className="w-full max-w-64">
        <p className="text-label tabular-nums">
          {work.name}
          {work.done > 0 && ` ${percent(work.done)}`}
        </p>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full origin-left bg-white transition-transform duration-200 ease-linear"
            style={{ transform: `scaleX(${work.done})` }}
          />
        </div>
      </div>
    </Cover>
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
  const { item } = self.props;
  return (
    <div className="sticky top-0 z-sticky -mx-4 -mt-3 bg-background pb-3 @lg/page:mx-0">
      <div className="relative aspect-video overflow-hidden bg-black text-white @lg/page:rounded-2xl">
        {src === null ? (
          <NotPlaying self={self} />
        ) : (
          <video
            key={src}
            ref={player.video}
            src={src}
            controls
            data-zone-gesture="disabled"
            playsInline
            preload="metadata"
            aria-label={item.title}
            {...(item.picture === null ? {} : { poster: item.picture })}
            {...player.on}
            onError={() => {
              const copy = playingOf(self)?.copy ?? null;
              if (copy !== null) self.send({ _tag: 'CopyBroken', key: copy });
            }}
            className="absolute inset-0 size-full"
          />
        )}
      </div>
    </div>
  );
}
