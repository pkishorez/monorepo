import { type CSSProperties, useState } from 'react';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import { strong } from '../../colours/index.ts';
import { isSettled, type Placed, shareTold } from '../story/index.ts';
import { useRoom, useTelling } from './room.tsx';

function Row({
  one,
  isOpen,
  onFold,
  onPick,
}: {
  readonly one: Placed;
  readonly isOpen: boolean;
  readonly onFold: () => void;
  readonly onPick: (topic: Placed) => void;
}) {
  const { story, at, word, told, hasBegun, isOver } = useTelling();
  const isHere = hasBegun && !isOver && story[at]?.topic === one;
  const now = hasBegun ? story[at] : undefined;
  const isHollow = now !== undefined && isSettled(now, one);
  const { name, colour } = one.topic;
  return (
    <div
      className="flex items-center"
      style={{ paddingLeft: `${Math.max(0, one.depth - 1) * 0.875}rem` }}
    >
      <Pressable
        aria-current={isHere ? 'step' : undefined}
        onClick={() => onPick(one)}
        className="relative flex min-h-11 min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-control px-2 text-left text-control [--press-weight:0.5] hover:bg-foreground/5 aria-[current]:bg-foreground/6 md:min-h-10"
      >
        {isHere && (
          <span
            aria-hidden
            className="absolute inset-0 origin-left bg-foreground/8 transition-transform duration-300 ease-linear"
            style={{ transform: `scaleX(${shareTold(story, at, word)})` }}
          />
        )}
        <span
          aria-hidden
          className="relative h-4 w-5 shrink-0 rounded-[5px] border-[1.5px] border-(--edge) bg-(--fill)"
          style={
            {
              '--fill': isHollow ? 'transparent' : strong(colour),
              '--edge': isHollow ? 'var(--muted-foreground)' : strong(colour),
            } as CSSProperties
          }
        />
        <span className="relative min-w-0 flex-1 truncate">{name}</span>
        {told.has(one) && !isHere && (
          <CheckIcon
            aria-label="told"
            className="relative size-4 shrink-0 text-muted-foreground"
          />
        )}
      </Pressable>
      {one.deeper.length > 0 ? (
        <Button
          variant="ghost"
          size="icon"
          haptic="light"
          aria-expanded={isOpen}
          aria-label={`Topics in ${name}`}
          onClick={onFold}
          className="text-muted-foreground"
        >
          <ChevronDownIcon
            aria-hidden
            className={`transition-transform duration-200 ease-out ${isOpen ? 'rotate-180' : ''}`}
          />
        </Button>
      ) : (
        <span aria-hidden className="w-11 shrink-0 pointer-fine:w-9" />
      )}
    </div>
  );
}

export function TopicList({
  onPick,
}: {
  readonly onPick: (topic: Placed) => void;
}) {
  const { root } = useRoom();
  const { story, at, hasBegun } = useTelling();
  const here = hasBegun ? story[at]?.topic : undefined;
  const [folded, setFolded] = useState<ReadonlyMap<Placed, boolean>>(new Map());

  const list = (one: Placed) => {
    const isInside = here?.isDeeper === true && here.above === one;
    const isOpen = isInside || (folded.get(one) ?? false);
    return (
      <li key={one.id}>
        <Row
          one={one}
          isOpen={isOpen}
          onFold={() => setFolded(new Map(folded).set(one, !isOpen))}
          onPick={onPick}
        />
        {one.deeper.length > 0 && (
          <div
            className={`grid transition-[grid-template-rows,opacity,visibility] duration-250 ease-in-out motion-reduce:transition-none ${isOpen ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr] opacity-0'}`}
          >
            <ul className="min-h-0 overflow-hidden">{one.deeper.map(list)}</ul>
          </div>
        )}
        {one.topics.length > 0 && <ul>{one.topics.map(list)}</ul>}
      </li>
    );
  };
  return <ul>{list(root)}</ul>;
}
