import { Button } from '@kestack/web-platform/ui/components/button';
import { keptFilm } from '../../../../../films/library.ts';
import { chapterAt } from '../shared/index.ts';

export function Chapters({
  film,
  t,
  onPick,
}: {
  readonly film: string;
  readonly t: number;
  readonly onPick: (t: number) => void;
}) {
  const { chapters } = keptFilm(film).score;
  if (chapters.length === 0) return null;
  const now = chapterAt(film, t);
  return (
    <nav aria-label="Chapters" className="-mx-2 flex flex-wrap gap-1">
      {chapters.map((chapter) => (
        <Button
          key={chapter.title}
          size="sm"
          variant="ghost"
          aria-current={chapter === now ? 'step' : undefined}
          className="text-muted-foreground aria-[current=step]:bg-muted aria-[current=step]:text-foreground"
          onClick={() => onPick(chapter.start)}
        >
          {chapter.title}
        </Button>
      ))}
    </nav>
  );
}
