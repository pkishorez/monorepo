import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { FilmPlayer } from './film-player.tsx';
import { FilmPost } from './film-post.tsx';
import { wordsIn } from './phrases.ts';
import { useRoom } from './room.tsx';
import type { Topic } from './telling.ts';

export function WatchOrRead() {
  const { form, setForm } = useRoom();
  return (
    <SegmentedControl
      aria-label="Watch or read"
      value={form}
      onValueChange={(next) => next && setForm(next)}
    >
      <SegmentedControlItem value="watch">Watch</SegmentedControlItem>
      <SegmentedControlItem value="read">Read</SegmentedControlItem>
    </SegmentedControl>
  );
}

export function Story({
  topic,
  isHidden,
  onOver,
}: {
  readonly topic: Topic;
  readonly isHidden: boolean;
  readonly onOver: () => void;
}) {
  const { form } = useRoom();
  if (form === 'read') return <FilmPost topic={topic} />;
  return (
    <>
      <FilmPlayer topic={topic} isHidden={isHidden} onOver={onOver} />
      <div className="sr-only">
        {topic.script.lines.map((line) => (
          <p key={line.id}>
            {wordsIn(line)
              .map(({ text }) => text)
              .join(' ')}
          </p>
        ))}
      </div>
    </>
  );
}
