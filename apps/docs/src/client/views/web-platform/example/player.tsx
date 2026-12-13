import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  DismissRegion,
  ImmersiveHero,
  useImmersiveProgress,
} from '@kestack/web-platform/ui/blocks/immersive-view';
import { motion, useTransform } from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import {
  CaptionsIcon,
  ChevronDownIcon,
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  RotateCwIcon,
} from 'lucide-react';

const notes = [
  'Frame the ridge before sunrise. Leave room above it for the sun to travel.',
  'Watch the gap between the horizon and the lower edge of the sun.',
  'Keep the camera still. Movement is easier to see against a fixed point.',
];

const HIDE_CONTROLS_WHILE_PLAYING_AFTER_MS = 2500;
const SKIP_S = 5;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function VideoControl({
  label,
  pressed,
  large,
  onClick,
  children,
}: {
  readonly label: string;
  readonly pressed?: boolean;
  readonly large?: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={pressed}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={
        large
          ? 'size-16 rounded-full bg-black/40 backdrop-blur-md [&_svg]:size-7 [&_svg]:fill-current'
          : 'rounded-full [&_svg]:size-5'
      }
    >
      {children}
    </Button>
  );
}

export function Player({
  title,
  poster,
  start,
  remember,
  close,
}: {
  readonly title: string;
  readonly poster: string;
  readonly start: number;
  readonly remember: (value: number) => void;
  readonly close: () => void;
}) {
  const media = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(start);
  const [length, setLength] = useState(24);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const [cc, setCc] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [shown, setShown] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [touched, touch] = useState(0);
  const pointer = useRef('mouse');
  const controlsArrive = useTransform(
    useImmersiveProgress(),
    [0.75, 1],
    [0, 1],
  );

  useEffect(() => {
    if (!shown || !playing || scrubbing) return;
    const timer = setTimeout(
      () => setShown(false),
      HIDE_CONTROLS_WHILE_PLAYING_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [shown, playing, scrubbing, touched]);

  function reveal() {
    setShown(true);
    touch((n) => n + 1);
  }
  function jump(value: number) {
    const to = Math.min(length, Math.max(0, value));
    if (media.current) media.current.currentTime = to;
    setTime(to);
    remember(to);
  }
  function toggle() {
    const video = media.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setError(true));
    else video.pause();
    reveal();
  }
  function captions() {
    const track = media.current?.textTracks[0];
    if (!track) return;
    track.mode = cc ? 'hidden' : 'showing';
    setCc(!cc);
    reveal();
  }

  const progress = length ? (time / length) * 100 : 0;

  return (
    <>
      <div
        className={
          expanded
            ? 'relative flex min-h-0 flex-1 flex-col justify-center'
            : 'relative shrink-0'
        }
      >
        <div aria-hidden className="absolute inset-0 bg-black" />
        <DismissRegion>
          <div
            role="group"
            aria-label="Video"
            tabIndex={0}
            className="group/player relative mx-auto w-full max-w-[calc(var(--player-height)*16/9)] outline-none [--player-height:42dvh] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-expanded:[--player-height:calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))]"
            data-expanded={expanded ? '' : undefined}
            onPointerDown={(event) => {
              pointer.current = event.pointerType;
            }}
            onPointerMove={(event) => {
              if (event.pointerType === 'mouse') reveal();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse' && playing) setShown(false);
            }}
            onClick={() => {
              const mouseTogglesPlaybackTapTogglesControls =
                pointer.current === 'mouse';
              if (mouseTogglesPlaybackTapTogglesControls) toggle();
              else if (shown) setShown(false);
              else reveal();
            }}
            onKeyDown={(event) => {
              const keys: Record<string, () => void> = {
                ' ': toggle,
                k: toggle,
                ArrowLeft: () => (jump(time - SKIP_S), reveal()),
                ArrowRight: () => (jump(time + SKIP_S), reveal()),
                c: captions,
                f: () => setExpanded(!expanded),
              };
              const run = keys[event.key];
              if (!run || event.target !== event.currentTarget) return;
              event.preventDefault();
              run();
            }}
          >
            <ImmersiveHero className="aspect-video w-full bg-black">
              <video
                className="size-full object-contain"
                ref={media}
                playsInline
                poster={poster}
                src="/first-light.mp4"
                onLoadedMetadata={(event) => {
                  if (Number.isFinite(event.currentTarget.duration))
                    setLength(event.currentTarget.duration);
                  jump(start);
                }}
                onError={() => setError(true)}
                onPlay={() => setPlaying(true)}
                onPause={() => {
                  setPlaying(false);
                  setShown(true);
                }}
                onEnded={() => setShown(true)}
                onTimeUpdate={(event) => {
                  setTime(event.currentTarget.currentTime);
                  remember(event.currentTarget.currentTime);
                }}
              >
                <track
                  kind="captions"
                  src="/first-light.vtt"
                  srcLang="en"
                  label="English"
                />
              </video>
            </ImmersiveHero>

            <motion.div
              style={{ opacity: controlsArrive }}
              className="pointer-events-none absolute inset-0"
            >
              <div
                {...{ [THEME_ATTRIBUTE]: 'dark' }}
                data-shown={shown || error ? '' : undefined}
                onFocus={reveal}
                className="pointer-events-none absolute inset-0 bg-transparent text-white opacity-0 transition-opacity duration-200 ease-out data-shown:pointer-events-auto data-shown:opacity-100"
              >
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0_0_0/0.55),transparent_28%,transparent_62%,oklch(0_0_0/0.7))]"
                />
                <div className="absolute inset-x-0 top-0 flex items-center justify-between p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
                  <VideoControl label="Close video" onClick={close}>
                    <ChevronDownIcon />
                  </VideoControl>
                  <VideoControl
                    label="Captions"
                    pressed={cc}
                    onClick={captions}
                  >
                    <CaptionsIcon
                      className={cc ? 'fill-current/20' : undefined}
                    />
                  </VideoControl>
                </div>

                <div className="absolute inset-0 m-auto flex h-fit items-center justify-center gap-8">
                  {error ? (
                    <div className="grid justify-items-center gap-3 text-center">
                      <p>The video didn’t load.</p>
                      <Button
                        variant="secondary"
                        className="rounded-full"
                        onClick={(event) => {
                          event.stopPropagation();
                          setError(false);
                          media.current?.load();
                        }}
                      >
                        Try again
                      </Button>
                    </div>
                  ) : (
                    <>
                      <VideoControl
                        label={`Back ${SKIP_S} seconds`}
                        onClick={() => (jump(time - SKIP_S), reveal())}
                      >
                        <RotateCcwIcon />
                      </VideoControl>
                      <VideoControl
                        large
                        label={playing ? 'Pause' : 'Play'}
                        onClick={toggle}
                      >
                        {playing ? <PauseIcon /> : <PlayIcon />}
                      </VideoControl>
                      <VideoControl
                        label={`Forward ${SKIP_S} seconds`}
                        onClick={() => (jump(time + SKIP_S), reveal())}
                      >
                        <RotateCwIcon />
                      </VideoControl>
                    </>
                  )}
                </div>

                <div
                  data-zone-gesture="disabled"
                  className="absolute inset-x-0 bottom-0 px-3 pb-1"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-caption font-medium tabular-nums">
                      {clock(time)}
                      <span className="text-white/60"> / {clock(length)}</span>
                    </span>
                    <VideoControl
                      label={expanded ? 'Show notes' : 'Fill the screen'}
                      pressed={expanded}
                      onClick={() => (setExpanded(!expanded), reveal())}
                    >
                      {expanded ? <MinimizeIcon /> : <MaximizeIcon />}
                    </VideoControl>
                  </div>
                  <div
                    className="group/seek relative h-6"
                    data-scrubbing={scrubbing ? '' : undefined}
                  >
                    <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25 transition-[scale] duration-150 ease-out group-data-scrubbing/seek:scale-y-150">
                      <div
                        className="h-full rounded-full bg-white"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div
                      aria-hidden
                      className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full bg-white shadow-sm transition-[scale] duration-150 ease-out group-data-scrubbing/seek:scale-125"
                      style={{ left: `${progress}%` }}
                    />
                    <input
                      className="absolute inset-x-0 top-1/2 h-11 w-full -translate-y-1/2 cursor-pointer appearance-none opacity-0"
                      type="range"
                      min={0}
                      max={length}
                      step={0.1}
                      value={time}
                      aria-label="Seek"
                      aria-valuetext={`${clock(time)} of ${clock(length)}`}
                      onPointerDown={() => setScrubbing(true)}
                      onPointerUp={() => (setScrubbing(false), reveal())}
                      onPointerCancel={() => setScrubbing(false)}
                      onChange={(event) =>
                        jump(event.currentTarget.valueAsNumber)
                      }
                    />
                  </div>
                </div>
              </div>
            </motion.div>

            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/20 transition-opacity duration-200 ease-out group-has-data-shown/player:opacity-0"
            >
              <div
                className="h-full bg-white"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </DismissRegion>
      </div>

      <div
        hidden={expanded}
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4 pb-3"
      >
        <h2 className="py-3 text-xl font-semibold text-balance">{title}</h2>
        <Tabs fill defaultValue="notes">
          <TabsList aria-label="Lesson">
            <TabsTab value="notes">Notes</TabsTab>
            <TabsTab value="chapters">Chapters</TabsTab>
          </TabsList>
          <TabsPanels>
            <TabsPanel value="notes">
              {notes.map((note, i) => (
                <section key={note} className="space-y-2 py-5">
                  <h3 className="text-label">
                    {['Composition', 'Timing', 'Movement'][i]}
                  </h3>
                  <p className="text-body leading-relaxed">{note}</p>
                  <img
                    className="aspect-video w-full rounded-xl object-cover"
                    src={'/study-' + i + '.jpg'}
                    alt=""
                  />
                </section>
              ))}
            </TabsPanel>
            <TabsPanel value="chapters">
              {notes.map((note, i) => (
                <div key={note} className="flex items-start gap-3 py-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="tabular-nums"
                    onClick={() => (jump(i * 8), reveal())}
                  >
                    {clock(i * 8)}
                  </Button>
                  <p className="pt-1.5">{note}</p>
                </div>
              ))}
            </TabsPanel>
          </TabsPanels>
        </Tabs>
      </div>
    </>
  );
}
