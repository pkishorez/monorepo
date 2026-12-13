import { Watch } from '@kestack/web-platform/ui/blocks/watch';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useCallback, useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

type Clip = {
  readonly id: string;
  readonly title: string;
  readonly line: string;
  readonly hue: number;
  readonly about: string;
};

const CLIPS: ReadonlyArray<Clip> = [
  {
    id: 'tides',
    title: 'How tides work, and why there are two a day',
    line: 'Ocean school · 4 min',
    hue: 220,
    about:
      'The moon pulls the sea toward it, and the earth away from the sea on the far side, so two bulges of water go round the world each day.',
  },
  {
    id: 'bread',
    title: 'A loaf with four ingredients',
    line: 'Slow kitchen · 12 min',
    hue: 30,
    about:
      'Flour, water, salt and time. The dough rests overnight, so the yeast does the kneading.',
  },
  {
    id: 'bikes',
    title: 'Truing a wheel at home',
    line: 'Workshop · 8 min',
    hue: 150,
    about:
      'A spoke key, a zip tie on the frame as a guide, and a quarter turn at a time.',
  },
];

/**
 * A video drawn on a canvas as it plays, so the page needs no file: a clock
 * that counts up and a bar that sweeps, so it is plain it keeps playing.
 */
function Player({ clip }: { readonly clip: Clip }) {
  const play = useCallback(
    (video: HTMLVideoElement | null) => {
      if (video === null) return;
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const pen = canvas.getContext('2d');
      const started = performance.now();
      let frame = 0;
      const draw = () => {
        frame = requestAnimationFrame(draw);
        if (pen === null) return;
        const seconds = (performance.now() - started) / 1000;
        pen.fillStyle = `oklch(0.35 0.08 ${clip.hue})`;
        pen.fillRect(0, 0, 640, 360);
        pen.fillStyle = `oklch(0.75 0.12 ${clip.hue})`;
        pen.fillRect(((seconds * 120) % 760) - 120, 300, 120, 12);
        pen.fillStyle = 'white';
        pen.font = '600 72px system-ui';
        pen.textAlign = 'center';
        pen.fillText(seconds.toFixed(1), 320, 200);
      };
      draw();
      if ('captureStream' in canvas) {
        video.srcObject = canvas.captureStream(30);
        void video.play().catch(() => {});
      }
      return () => cancelAnimationFrame(frame);
    },
    [clip.hue],
  );
  return <video ref={play} muted playsInline data-clip={clip.id} />;
}

export function Videos() {
  const [open, setOpen] = useState<Clip | null>(null);
  const [minimized, setMinimized] = useState(false);
  const play = (clip: Clip) => {
    setOpen(clip);
    setMinimized(false);
  };
  return (
    <Panel>
      <div className="flex flex-col gap-2">
        {CLIPS.map((clip) => (
          <div
            key={clip.id}
            className="flex min-h-row-2 items-center justify-between gap-3"
          >
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-control">{clip.title}</span>
              <span className="text-caption text-muted-foreground">
                {clip.line}
              </span>
            </div>
            <Button variant="secondary" onClick={() => play(clip)}>
              Watch
            </Button>
          </div>
        ))}
      </div>
      {open === null ? null : (
        <Watch
          key={open.id}
          video={<Player clip={open} />}
          title={open.title}
          line={open.line}
          minimized={minimized}
          onMinimizedChange={setMinimized}
          onClose={() => setOpen(null)}
        >
          <div className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Button>Save</Button>
              <Button variant="secondary">Share</Button>
            </div>
            <p className="text-body">{open.about}</p>
            {Array.from({ length: 8 }, (_, at) => (
              <p key={at} className="text-body text-muted-foreground">
                Part {at + 1}. More of what the video goes through, long enough
                that the details scroll under the video while it stays pinned at
                the top.
              </p>
            ))}
          </div>
        </Watch>
      )}
    </Panel>
  );
}
