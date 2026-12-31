import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { FilmPlayer } from './film-player.tsx';
import { FilmPost } from './film-post.tsx';
import { wordsIn } from './phrases.ts';
import { useRoom } from './room.tsx';
import type { Lesson } from './telling.ts';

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
  lesson,
  isHidden,
  onOver,
}: {
  readonly lesson: Lesson;
  readonly isHidden: boolean;
  readonly onOver: () => void;
}) {
  const { form } = useRoom();
  if (form === 'read') return <FilmPost lesson={lesson} />;
  return (
    <>
      <FilmPlayer lesson={lesson} isHidden={isHidden} onOver={onOver} />
      <div className="sr-only">
        {lesson.script.lines.map((line) => (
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
