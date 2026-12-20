import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { DeckFrame } from '../../../view/shared/index.ts';
import type { StageShape } from '../shape.ts';
import { placedOf, liveId } from '../shared/index.ts';
import { LiveVideo } from './live-video.tsx';
import { Mover } from './mover.tsx';

export function Body({
  root,
  model,
  state,
  send,
}: ViewPropsOf<typeof StageShape>) {
  const live = liveId(state);
  const slides = state._tag === 'Slides';
  const moved = (x: number, y: number) => send({ _tag: 'Moved', x, y });
  return (
    <div
      {...root}
      className="group relative h-full overflow-hidden bg-black select-none"
    >
      {model.deck !== null && (
        <div
          className="absolute inset-0 transition-opacity duration-200 ease-out"
          style={{
            opacity: slides ? 1 : 0,
            pointerEvents: slides ? 'auto' : 'none',
          }}
        >
          <DeckFrame
            deck={model.deck}
            mode="stage"
            slide={model.slide}
            step={model.step}
            interactive={slides}
            onReady={({ slides: list }) =>
              send({ _tag: 'Loaded', slides: list })
            }
            onKey={(key) => send({ _tag: 'Keyed', key })}
            className="absolute inset-0"
          />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0">
        {model.watched.map((source) => (
          <LiveVideo
            key={source.id}
            id={source.id}
            visible={live === source.id}
            placed={placedOf(model, source.id)}
            onSize={(width, height) =>
              send({ _tag: 'Sized', id: source.id, width, height })
            }
            onLost={() => send({ _tag: 'Lost', id: source.id })}
          />
        ))}
        {state._tag === 'Waiting' && (
          <div className="absolute inset-0 grid place-items-center">
            <p className="text-[15px] text-ink-faint">Waiting for a window…</p>
          </div>
        )}
      </div>
      {slides ? (
        <Mover
          className="absolute inset-x-0 top-0 z-10 grid h-6 cursor-grab place-items-center active:cursor-grabbing"
          onMove={moved}
        >
          <span className="h-1 w-10 rounded-full bg-white/0 transition-colors duration-150 ease-out group-hover:bg-white/35" />
        </Mover>
      ) : (
        <Mover
          className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
          onMove={moved}
        />
      )}
    </div>
  );
}
