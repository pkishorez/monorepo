import { useEffect, useRef, useState } from 'react';
import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';
import {
  type MotionValue,
  useMotionValue,
  useMotionValueEvent,
} from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Slider } from '@kestack/web-platform/ui/components/slider';
import { FilmStill } from './film-still.tsx';
import { type Playback, type Playing, startPlayback } from './playback.ts';
import { useRoom } from './room.tsx';
import { Steps } from './steps.tsx';
import { clock, type Lesson } from './telling.ts';

const PRESSES = {
  waiting: { name: 'Play', icon: PlayIcon },
  playing: { name: 'Pause', icon: PauseIcon },
  paused: { name: 'Play', icon: PlayIcon },
  over: { name: 'Play again', icon: RotateCcwIcon },
} as const;

const mayPlayAtOnce = () =>
  navigator.userActivation?.hasBeenActive &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

function Time({
  time,
  seconds,
  onSeek,
}: {
  readonly time: MotionValue<number>;
  readonly seconds: number;
  readonly onSeek: (time: number) => void;
}) {
  const [now, setNow] = useState(0);
  useMotionValueEvent(time, 'change', (next) =>
    setNow(Math.round(next * 20) / 20),
  );
  return (
    <>
      <Slider
        className="flex-1"
        label="Time in the video"
        value={now}
        max={seconds}
        step={0.05}
        says={(value) => `${Math.round(value)} seconds`}
        onValueChange={onSeek}
      />
      <span className="px-1 text-caption text-muted-foreground tabular-nums">
        {clock(now)} / {clock(seconds)}
      </span>
    </>
  );
}

export function FilmPlayer({
  lesson,
  isHidden,
  onOver,
}: {
  readonly lesson: Lesson;
  readonly isHidden: boolean;
  readonly onOver: () => void;
}) {
  const { night, voice, isMuted, setIsMuted } = useRoom();
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const playback = useRef<Playback>(undefined);
  const time = useMotionValue(0);
  const [playing, setPlaying] = useState<Playing>('waiting');

  useEffect(() => {
    if (!frame.current || !stage.current || !voice.current) return;
    const started = startPlayback({
      lesson,
      frame: frame.current,
      stage: stage.current,
      voice: voice.current,
      night,
      time,
      onChange: setPlaying,
    });
    playback.current = started;
    if (mayPlayAtOnce()) started.play();
    return started.end;
  }, [lesson, night, voice, time]);

  useEffect(() => {
    if (isHidden) playback.current?.pause();
  }, [isHidden]);

  useEffect(() => {
    if (playing === 'over') onOver();
  }, [playing, onOver]);

  const { name, icon: Icon } = PRESSES[playing];
  const press = () =>
    playing === 'playing'
      ? playback.current?.pause()
      : playback.current?.play();
  const Sound = isMuted ? VolumeXIcon : Volume2Icon;
  return (
    <section aria-label="Video" className="flex flex-col gap-1">
      <div
        ref={frame}
        className="relative isolate aspect-[38/51] cursor-pointer overflow-hidden rounded-surface bg-(--stage) @xl/page:aspect-video"
        onClick={press}
      >
        <div
          ref={stage}
          aria-hidden
          className={`pointer-events-none absolute inset-0 isolate select-none ${playing === 'playing' ? '*:will-change-transform' : ''}`}
        />
        {playing === 'waiting' && (
          <div className="absolute inset-0 grid place-items-center transition-opacity delay-100 duration-200 ease-out starting:opacity-0">
            <div className="col-start-1 row-start-1 w-full opacity-35 @xl/page:w-3/5">
              <FilmStill lesson={lesson} />
            </div>
            <Button className="col-start-1 row-start-1">
              <PlayIcon aria-hidden />
              Play
            </Button>
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label={name} onClick={press}>
          <Icon aria-hidden />
        </Button>
        <Time
          time={time}
          seconds={lesson.script.seconds}
          onSeek={(to) => playback.current?.seek(to)}
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label={isMuted ? 'Turn the sound on' : 'Turn the sound off'}
          onClick={() => setIsMuted(!isMuted)}
        >
          <Sound aria-hidden />
        </Button>
      </div>
      <Steps
        lesson={lesson}
        time={time}
        onGo={(to) => {
          playback.current?.seek(to);
          playback.current?.play();
        }}
      />
    </section>
  );
}
