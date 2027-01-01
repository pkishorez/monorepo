import { memo, useMemo } from 'react';
import { ON_COLOUR, strong } from '../../colours/index.ts';
import type { Placed } from '../story/index.ts';
import { NAME_SIZE } from './draw.ts';

const CUE = '\n';

interface Shown {
  readonly one: Placed;
  readonly cues: string;
  readonly isOnStage: boolean;
}

const looksTheSame = (was: Shown, is: Shown) =>
  was.one === is.one && (!is.isOnStage || was.cues === is.cues);

const Picture = memo(function Picture({ one, cues }: Shown) {
  const reached = useMemo(() => {
    const all = new Set(cues.split(CUE));
    return (cue: string) => all.has(cue);
  }, [cues]);
  const { film: Film } = one.topic;
  return <Film reached={reached} />;
}, looksTheSame);

export function TopicBlock({
  one,
  cues,
  picks,
  isOnStage,
  isLit,
}: {
  readonly one: Placed;
  readonly picks: number;
  readonly isOnStage: boolean;
  readonly cues: ReadonlySet<string>;
  readonly isLit: boolean;
}) {
  const { name, colour } = one.topic;
  const hasColour = isLit && !one.isNested;
  return (
    <div
      data-topic={one.id}
      className={`invisible absolute top-0 left-0 overflow-clip transition-colors duration-500 ${one.isNested ? 'bg-card' : 'bg-(--panel) shadow-[0_1px_1px_#2b211f14,0_10px_24px_-10px_#2b211f40]'}`}
      style={{
        color: hasColour
          ? ON_COLOUR
          : one.isNested
            ? 'var(--foreground)'
            : 'var(--muted-foreground)',
      }}
    >
      <span
        className="absolute inset-0 transition-opacity duration-500 ease-in-out"
        style={{
          background: one.isNested ? 'var(--panel)' : strong(colour),
          opacity: isLit || one.isNested ? 1 : 0,
        }}
      />
      <div
        data-tray
        className={`absolute bg-card opacity-0 ${one.isNested ? 'inset-0' : 'inset-x-3 top-[54px] bottom-3 rounded-[16px]'}`}
      />
      <div
        data-film
        className="absolute top-0 left-0 origin-top-left overflow-hidden text-foreground opacity-0"
      >
        <Picture
          key={picks}
          isOnStage={isOnStage}
          one={one}
          cues={[...cues].join(CUE)}
        />
      </div>
      {name.split(' ').map((word) => (
        <b
          key={word}
          data-word
          className="absolute top-0 left-0 origin-top-left font-semibold tracking-[-0.015em] leading-none whitespace-nowrap"
          style={{ fontSize: NAME_SIZE }}
        >
          {word}
        </b>
      ))}
    </div>
  );
}
