import { shareTold } from '../story/index.ts';
import { useTelling } from './room.tsx';

export function ToldFill() {
  const { story, at, word } = useTelling();
  return (
    <span
      key={story[at]?.topic.id}
      aria-hidden
      className="absolute inset-0 origin-left bg-foreground/8 transition-[transform,opacity] duration-300 ease-linear starting:opacity-0"
      style={{ transform: `scaleX(${shareTold(story, at, word)})` }}
    />
  );
}
