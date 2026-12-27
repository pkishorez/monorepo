import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { useTrailOpen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { playerProblem } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';

export function Player({
  title,
  picture,
  ...self
}: ViewPropsOf<typeof VideoShape> & {
  readonly title: string;
  readonly picture: ReactNode;
}) {
  const {
    model: { source, asked },
    send,
  } = self;
  const video = useRef<HTMLVideoElement>(null);
  const url = source?.url;
  const [drawn, setDrawn] = useState<string>();
  const problem = playerProblem(self);
  const isOpen = useTrailOpen();
  const isOpenNow = useRef(isOpen);

  useEffect(() => {
    isOpenNow.current = isOpen;
    if (!isOpen) video.current?.pause();
  }, [isOpen]);

  useEffect(() => {
    if (url === undefined) video.current?.load();
  }, [url]);

  useEffect(() => {
    const player = video.current;
    if (player === null || url === undefined) return;
    const follow = () => {
      if (asked.time !== null) player.currentTime = asked.time;
      if (!asked.play) player.pause();
      else if (!isOpenNow.current)
        send({ _tag: 'PlayingChanged', playing: false });
      else
        player
          .play()
          .catch(() =>
            send({ _tag: 'PlayingChanged', playing: !player.paused }),
          );
    };
    if (player.readyState >= player.HAVE_METADATA) {
      follow();
      return;
    }
    player.addEventListener('loadedmetadata', follow, { once: true });
    return () => player.removeEventListener('loadedmetadata', follow);
  }, [url, asked, send]);

  const tellTime = () => {
    const player = video.current;
    if (player !== null && player.readyState >= player.HAVE_METADATA)
      send({ _tag: 'Played', time: player.currentTime });
  };

  return (
    <div
      data-zone-gesture="disabled"
      className="relative flex shrink-0 justify-center bg-black text-white"
    >
      <div className="relative aspect-video max-h-[45dvh] w-full max-w-[80dvh]">
        <div
          aria-hidden
          className={cn(
            'absolute inset-0',
            url !== undefined && drawn === url && 'invisible',
          )}
        >
          {picture}
        </div>
        <video
          ref={video}
          src={url}
          aria-label={title}
          controls={url !== undefined}
          playsInline
          preload="metadata"
          className={cn(
            'relative size-full object-contain',
            url === undefined && 'invisible',
          )}
          onLoadedData={() => setDrawn(url)}
          onTimeUpdate={tellTime}
          onSeeked={tellTime}
          onPlay={() => {
            setDrawn(url);
            send({ _tag: 'PlayingChanged', playing: true });
          }}
          onPause={() => send({ _tag: 'PlayingChanged', playing: false })}
          onError={() => {
            if (url !== undefined) send({ _tag: 'SourceLost' });
          }}
        />
        {problem !== null && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-center">
            <p role="status" className="text-label font-normal text-pretty">
              {problem === 'away'
                ? 'This video isn’t on this device.'
                : 'This video couldn’t be played.'}
            </p>
            {problem === 'broken' && (
              <Button
                variant="secondary"
                onClick={() => send({ _tag: 'PlayAgainAsked' })}
              >
                Try again
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
