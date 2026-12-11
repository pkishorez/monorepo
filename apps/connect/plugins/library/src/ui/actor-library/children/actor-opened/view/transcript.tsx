import { useEffect, useRef } from 'react';
import type {
  Cut,
  Transcript as Heard,
  Version,
} from '../../../../../actions.ts';
import { Waiting } from '../../../view/shared/index.ts';
import { kindOf } from './cut-times.ts';
import { LINE, Time } from './summary.tsx';
import type { Player } from './use-player.ts';

const FOLLOW_AFTER = 4000;

const LONG = 10;

const cutAt = (cuts: ReadonlyArray<Cut>, at: number) =>
  cuts.find(
    ({ start, end }) => end - start > LONG && at >= start && at < end,
  ) ?? null;

export function Transcript({
  transcript,
  version,
  cuts,
  player,
}: {
  readonly transcript: Heard | null;
  readonly version: Version;
  readonly cuts: ReadonlyArray<Cut>;
  readonly player: Player;
}) {
  const list = useRef<HTMLOListElement>(null);
  const touched = useRef(0);
  const lines = transcript?.ready === true ? transcript.lines : [];
  const active = lines.findLastIndex(({ start }) => start <= player.time + 0.1);
  useEffect(() => {
    if (active < 1 || Date.now() - touched.current < FOLLOW_AFTER) return;
    const line = list.current?.children[active];
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    line?.scrollIntoView({
      block: 'center',
      behavior: still ? 'auto' : 'smooth',
    });
  }, [active]);
  if (transcript === null) return <Waiting />;
  if (!transcript.ready)
    return (
      <p className="text-body text-pretty text-muted-foreground">
        {transcript.why ?? 'There is no transcript.'}
      </p>
    );
  const touch = () => {
    touched.current = Date.now();
  };
  return (
    <ol ref={list} aria-label="Transcript" onWheel={touch} onTouchMove={touch}>
      {lines.map(({ start, end, text }, index) => {
        const cut =
          version === 'original' ? cutAt(cuts, (start + end) / 2) : null;
        return (
          <li key={`${start}:${index}`}>
            <button
              type="button"
              aria-current={index === active ? 'true' : undefined}
              onClick={() => {
                touched.current = 0;
                player.seek(start);
              }}
              className={`${LINE} ${index === active ? 'text-foreground' : 'text-muted-foreground'}`}
            >
              <Time at={start} />
              <span className="min-w-0 text-body text-pretty">
                <span className={cut === null ? '' : 'line-through opacity-60'}>
                  {text}
                </span>
                {cut !== null && (
                  <span
                    role="img"
                    aria-label={`Cut: ${kindOf(cut.kind).one}`}
                    className="ml-2 inline-block size-2 rounded-full"
                    style={{ background: kindOf(cut.kind).color }}
                  />
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
