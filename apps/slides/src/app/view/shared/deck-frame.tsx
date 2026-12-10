import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface FrameSlide {
  readonly title: string;
  readonly notes: string;
  readonly steps: number;
}

export interface FrameReady {
  readonly title: string;
  readonly slides: ReadonlyArray<FrameSlide>;
}

const WIDTH = 1920;
const HEIGHT = 1080;

const deckOrigin = window.slides?.deckOrigin || __DECK_ORIGIN__;

const urlOf = (deck: string, mode: string, slide: number, step: number) =>
  `${deckOrigin}/deck/${encodeURIComponent(deck)}/?mode=${mode}&slide=${slide}&step=${step}`;

export function DeckFrame({
  deck,
  mode,
  slide = 0,
  step = 0,
  version = 0,
  onReady,
  onKey,
  interactive = false,
  className = '',
}: {
  readonly deck: string;
  readonly mode: 'stage' | 'preview' | 'thumb';
  readonly slide?: number;
  readonly step?: number;
  readonly version?: number;
  readonly onReady?: (ready: FrameReady) => void;
  readonly onKey?: (key: string) => void;
  readonly interactive?: boolean;
  readonly className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const place = useRef({ slide, step });
  place.current = { slide, step };
  const src = useMemo(
    () => urlOf(deck, mode, place.current.slide, place.current.step),
    [deck, mode, version],
  );
  const handlers = useRef({ onReady, onKey });
  handlers.current = { onReady, onKey };

  useLayoutEffect(() => {
    const node = box.current;
    if (node === null) return;
    const measure = () =>
      setScale(Math.min(node.clientWidth / WIDTH, node.clientHeight / HEIGHT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const heard = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const data = event.data as {
        deckFrame?: boolean;
        type?: string;
        key?: string;
        title?: string;
        slides?: ReadonlyArray<FrameSlide>;
      };
      if (data?.deckFrame !== true) return;
      if (data.type === 'ready') {
        frame.current?.contentWindow?.postMessage(
          { deckFrame: true, type: 'go', ...place.current },
          '*',
        );
        handlers.current.onReady?.({
          title: data.title ?? deck,
          slides: data.slides ?? [],
        });
      }
      if (data.type === 'key' && data.key) handlers.current.onKey?.(data.key);
    };
    window.addEventListener('message', heard);
    return () => window.removeEventListener('message', heard);
  }, [deck]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { deckFrame: true, type: 'go', slide, step },
      '*',
    );
  }, [slide, step]);

  return (
    <div
      ref={box}
      className={`overflow-hidden ${className.includes('absolute') ? '' : 'relative'} ${className}`}
    >
      <iframe
        key={`${deck}:${version}`}
        ref={frame}
        src={src}
        title={deck}
        tabIndex={interactive ? 0 : -1}
        style={{
          width: WIDTH,
          height: HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: '50% 50%',
          position: 'absolute',
          left: '50%',
          top: '50%',
          border: 0,
          pointerEvents: interactive ? 'auto' : 'none',
          opacity: scale === 0 ? 0 : 1,
        }}
      />
    </div>
  );
}
