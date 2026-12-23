import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { lineNow, notesOf } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';
import { Moment } from './moment.tsx';
import { PlayButton } from './play-button.tsx';

const Line = memo(Moment);

export function Transcript(self: ViewPropsOf<typeof VideoShape>) {
  const { model, send } = self;
  const lines = notesOf(self)?.transcript ?? [];
  const now = lineNow(self);
  const page = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [follows, setFollows] = useState(true);
  const leave = () => setFollows(false);

  useEffect(() => {
    const line = list.current?.children[now];
    if (!follows || line === undefined) return;
    const frame = requestAnimationFrame(() => {
      if (page.current === null) return;
      const seen = page.current.getBoundingClientRect();
      const { top, height } = line.getBoundingClientRect();
      const away = top + height / 2 - (seen.top + seen.height / 2);
      const isFar = Math.abs(away) > 2 * seen.height;
      const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
      page.current.scrollBy({
        top: away,
        behavior: isFar || isStill ? 'instant' : 'smooth',
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [now, follows]);

  const pick = useCallback(
    (time: number) => {
      setFollows(true);
      send({ _tag: 'MomentPicked', time });
    },
    [send],
  );

  return (
    <Page
      scrollRef={page}
      header={
        <Header>
          <TrailBack label="Back to the video" />
          <HeaderTitle>Transcript</HeaderTitle>
          <HeaderActions>
            <PlayButton model={model} send={send} />
          </HeaderActions>
        </Header>
      }
      dock={
        !follows && now >= 0 ? (
          <Dock>
            <Button variant="secondary" onClick={() => setFollows(true)}>
              Back to what is playing
            </Button>
          </Dock>
        ) : undefined
      }
    >
      <ol
        ref={list}
        className="-mx-2 flex flex-col pt-2"
        onWheel={leave}
        onTouchMove={leave}
      >
        {lines.map(({ start, text }, index) => (
          <li key={start}>
            <Line at={start} isNow={index === now} onPick={pick}>
              {text}
            </Line>
          </li>
        ))}
      </ol>
    </Page>
  );
}
