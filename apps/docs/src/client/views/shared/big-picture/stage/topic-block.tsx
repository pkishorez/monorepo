import { type CSSProperties, memo, useMemo } from 'react';
import { ON_COLOUR, soft, strong } from '../../colours/index.ts';
import type { Placed } from '../story/index.ts';
import type { Spot } from './spots.ts';

export const ROOM_SCALE = 0.2;
const CUE = '\n';

const Picture = memo(function Picture({
  one,
  cues,
}: {
  readonly one: Placed;
  readonly cues: string;
}) {
  const reached = useMemo(() => {
    const all = new Set(cues.split(CUE));
    return (cue: string) => all.has(cue);
  }, [cues]);
  const { film: Film } = one.topic;
  return Film ? <Film reached={reached} /> : null;
});

const countIn = (one: Placed) => one.topics.length || one.deeper.length;

export function TopicBlock({
  one,
  spot,
  cues,
  isSettled,
  isNext,
}: {
  readonly one: Placed;
  readonly spot: Spot;
  readonly cues: ReadonlySet<string>;
  readonly isSettled: boolean;
  readonly isNext: boolean;
}) {
  const { name, colour } = one.topic;
  const count = countIn(one);
  const isPlain = one.isDeeper || one.above === undefined;
  const fill = isPlain
    ? one.above
      ? 'var(--card)'
      : 'var(--foreground)'
    : strong(colour);
  const ink = one.isDeeper
    ? 'var(--foreground)'
    : one.above
      ? ON_COLOUR
      : 'var(--background)';
  return (
    <div
      data-topic={one.id}
      className="absolute top-0 left-0 overflow-hidden rounded-[14px] text-center"
      style={
        {
          width: spot.width,
          height: spot.height,
          visibility: 'hidden',
          '--ink': isSettled ? 'var(--muted-foreground)' : ink,
          boxShadow: isNext
            ? '0 0 0 2.5px var(--background), 0 0 0 5px var(--foreground)'
            : '0 1px 5px #0000000f',
          transition: 'box-shadow 0.5s ease',
        } as CSSProperties
      }
    >
      <span
        className="absolute inset-0 rounded-[inherit] transition-opacity duration-700 ease-in-out"
        style={{ background: fill, opacity: isSettled ? 0 : 1 }}
      />
      <span
        className="absolute inset-0 rounded-[inherit] border-[1.5px] border-(--line) transition-opacity duration-700 ease-in-out"
        style={{ opacity: isSettled || one.isDeeper ? 1 : 0 }}
      />
      <div
        data-room
        className="absolute top-0 left-0 origin-top-left text-foreground opacity-0"
        style={{
          width: spot.width / ROOM_SCALE,
          height: spot.height / ROOM_SCALE,
          transform: `scale(${ROOM_SCALE})`,
          background: soft(colour),
        }}
      >
        <div
          data-picture
          className="absolute inset-x-[4%] top-[22%] bottom-[5%] rounded-[26px] bg-card p-3"
        >
          <Picture one={one} cues={[...cues].join(CUE)} />
        </div>
      </div>
      <div
        data-label
        className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-0.5"
      >
        <b
          data-name
          className="font-loud text-[17px] leading-[1.1] whitespace-nowrap"
        >
          {name}
        </b>
        {count > 0 && (
          <small data-count className="text-[12px] leading-[1.2] font-medium">
            {count} {count === 1 ? 'topic' : 'topics'}
          </small>
        )}
      </div>
    </div>
  );
}
