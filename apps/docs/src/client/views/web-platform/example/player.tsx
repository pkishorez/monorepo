import { useRef, useState } from 'react';
import { DismissRegion } from '@kestack/web-platform/ui/blocks/immersive-view';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import {
  CaptionsIcon,
  ChevronDownIcon,
  MaximizeIcon,
  PauseIcon,
  PlayIcon,
} from 'lucide-react';

const notes = [
  'Frame the ridge before sunrise. Leave room above it for the sun to travel.',
  'Watch the gap between the horizon and the lower edge of the sun.',
  'Keep the camera still. Movement is easier to see against a fixed point.',
];
export function Player({
  title,
  start,
  remember,
  close,
}: {
  readonly title: string;
  readonly start: number;
  readonly remember: (value: number) => void;
  readonly close: () => void;
}) {
  const media = useRef<HTMLVideoElement>(null);
  const [time, seek] = useState(start);
  const [playing, play] = useState(false);
  const [error, fail] = useState(false);
  const [cc, caption] = useState(false);
  const [expanded, expand] = useState(false);
  function jump(value: number) {
    if (media.current) media.current.currentTime = value;
    seek(value);
    remember(value);
  }
  return (
    <>
      <div
        className={
          expanded
            ? 'flex min-h-0 flex-1 flex-col justify-center bg-black'
            : 'shrink-0'
        }
      >
        <DismissRegion>
          <video
            className={
              expanded
                ? 'h-[calc(100dvh-7rem)] w-full object-contain'
                : 'aspect-video max-h-[42dvh] w-full bg-black object-contain'
            }
            ref={media}
            playsInline
            poster="/first-light.jpg"
            src="/first-light.mp4"
            onLoadedMetadata={() => jump(start)}
            onError={() => fail(true)}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onTimeUpdate={(e) => {
              seek(e.currentTarget.currentTime);
              remember(e.currentTarget.currentTime);
            }}
          >
            <track
              kind="captions"
              src="/first-light.vtt"
              srcLang="en"
              label="English"
            />
          </video>
        </DismissRegion>
        <div className="flex items-center gap-1 bg-background px-2 py-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close video"
            onClick={close}
          >
            <ChevronDownIcon />
          </Button>
          <Button
            size="icon"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={() => {
              if (playing) media.current?.pause();
              else void media.current?.play().catch(() => fail(true));
            }}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </Button>
          <input
            className="h-11 min-w-0 flex-1 accent-foreground"
            type="range"
            min={0}
            max={24}
            step={0.1}
            value={time}
            aria-label="Seek"
            onChange={(e) => jump(e.currentTarget.valueAsNumber)}
          />
          <span className="text-caption tabular-nums">
            0:{String(Math.floor(time)).padStart(2, '0')}
          </span>
          <Button
            size="icon"
            variant={cc ? 'secondary' : 'ghost'}
            aria-label="Captions"
            aria-pressed={cc}
            onClick={() => {
              const track = media.current?.textTracks[0];
              if (track) {
                track.mode = cc ? 'hidden' : 'showing';
                caption(!cc);
              }
            }}
          >
            <CaptionsIcon />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={expanded ? 'Show notes' : 'Expand video'}
            aria-pressed={expanded}
            onClick={() => expand(!expanded)}
          >
            <MaximizeIcon />
          </Button>
        </div>
        {error && (
          <Button
            onClick={() => {
              fail(false);
              media.current?.load();
            }}
          >
            Retry video
          </Button>
        )}
      </div>
      <div
        hidden={expanded}
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4 pb-3"
      >
        <h2 className="py-3 text-xl font-semibold">{title}</h2>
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
                  <Button variant="secondary" onClick={() => jump(i * 8)}>
                    0:{String(i * 8).padStart(2, '0')}
                  </Button>
                  <p>{note}</p>
                </div>
              ))}
            </TabsPanel>
          </TabsPanels>
        </Tabs>
      </div>
    </>
  );
}
