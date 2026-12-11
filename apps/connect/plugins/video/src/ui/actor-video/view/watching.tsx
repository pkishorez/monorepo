import { useEffect, useRef, useState } from 'react';
import type { Summary, Transcript } from '../../../actions.ts';
import type { Pane, Shown } from '../logic/shared/index.ts';
import type { CHOICES } from './format.ts';
import { Player, Screen, type Version } from './player.tsx';
import { Trim } from './trim.tsx';
import { Watch } from './watch.tsx';

type Choice = (typeof CHOICES)[number]['value'];

export function Watching({
  video,
  src,
  version,
  choice,
  online,
  watching,
  pane,
  transcript,
  summary,
  onClose,
  onVersion,
  onWatch,
  onUnwatch,
  onPane,
  onChoice,
  onTrim,
  onCancel,
  onKeep,
  onForget,
  onChangeRetried,
}: {
  readonly video: Shown | null;
  readonly src: string | null;
  readonly version: Version;
  readonly choice: Choice;
  readonly online: boolean;
  readonly watching: boolean;
  readonly pane: Pane;
  readonly transcript: Transcript | null;
  readonly summary: Summary | null;
  readonly onClose: () => void;
  readonly onVersion: (version: Version) => void;
  readonly onWatch: () => void;
  readonly onUnwatch: () => void;
  readonly onPane: (pane: Pane) => void;
  readonly onChoice: (choice: Choice) => void;
  readonly onTrim: () => void;
  readonly onCancel: () => void;
  readonly onKeep: () => void;
  readonly onForget: () => void;
  readonly onChangeRetried: () => void;
}) {
  const at = useRef(0);
  const player = useRef<HTMLVideoElement | null>(null);
  const [time, setTime] = useState(0);
  const playing = `${video?.id ?? ''}:${version}`;
  const [shown, setShown] = useState(playing);
  if (shown !== playing) {
    setShown(playing);
    setTime(0);
  }
  useEffect(() => {
    at.current = 0;
  }, [playing]);
  const onTime = (seconds: number) => {
    at.current = seconds;
    setTime(seconds);
  };
  const screen = (
    <Screen
      src={src}
      at={at}
      playerRef={player}
      onTime={onTime}
      className={
        watching
          ? 'aspect-video max-h-[60dvh] w-full lg:max-h-none lg:rounded-xl'
          : 'aspect-video rounded-xl'
      }
    />
  );
  return (
    <>
      <Player
        video={video}
        open={video !== null && !watching}
        version={version}
        screen={watching ? null : screen}
        trim={
          video === null ? null : (
            <Trim
              video={video}
              choice={choice}
              onChoice={onChoice}
              onTrim={onTrim}
              onCancel={onCancel}
            />
          )
        }
        online={online}
        onChangeRetried={onChangeRetried}
        onClose={onClose}
        onVersion={onVersion}
        onWatch={onWatch}
        onKeep={onKeep}
        onForget={onForget}
      />
      <Watch
        video={video}
        open={video !== null && watching}
        version={version}
        pane={pane}
        screen={watching ? screen : null}
        time={time}
        transcript={transcript}
        summary={summary}
        onClose={onUnwatch}
        onVersion={onVersion}
        onPane={onPane}
        onSeek={(seconds) => {
          const element = player.current;
          if (element === null) return;
          element.currentTime = seconds;
          void element.play().catch(() => undefined);
        }}
      />
    </>
  );
}
