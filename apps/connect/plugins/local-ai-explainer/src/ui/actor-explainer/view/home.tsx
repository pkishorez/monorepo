import { PlayIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  captionOf,
  continueOf,
  nextOf,
  resume,
  seriesOf,
} from '../logic/shared/index.ts';
import { Cover } from './cover.tsx';
import type { Self } from './props.ts';
import { Row } from './row.tsx';

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-4">
      <Skeleton className="aspect-video w-full rounded-card" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

function Continue({ self }: { readonly self: Self }) {
  const next = continueOf(self);
  if (!next) return null;
  const { job, index, started } = next;
  const lesson = job.lessons[index]!;
  const play = () =>
    self.send({ _tag: 'LessonOpened', id: job.id, lesson: index });
  return (
    <section
      aria-label={started ? 'Continue watching' : 'Start watching'}
      className="flex flex-col gap-3"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={play}
        className="block touch-manipulation overflow-hidden rounded-card transition-[scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] motion-safe:active:scale-97"
      >
        <Cover self={self} job={job} index={index} className="w-full" />
      </button>
      <div className="flex flex-col gap-1">
        <p className="truncate text-caption text-muted-foreground">
          {job.topic} · Lesson {index + 1} of {job.lessons.length}
        </p>
        <h2 className="text-lede font-semibold text-pretty">{lesson.title}</h2>
      </div>
      <Button className="self-start" onClick={play}>
        <PlayIcon aria-hidden />
        {resume(self, job, index)}
      </Button>
    </section>
  );
}

export function Home({ self }: { readonly self: Self }) {
  const jobs = seriesOf(self);
  if (!jobs) return <Loading />;
  if (!jobs.length)
    return (
      <Empty className="flex-1">
        <EmptyTitle>What would you like to learn?</EmptyTitle>
        <EmptyDescription>
          Name a topic and {self.props.computer.name} makes a short narrated
          series about it.
        </EmptyDescription>
        <EmptyActions>
          <Button
            disabled={!self.props.computer.reachable}
            onClick={() => self.send({ _tag: 'Opened' })}
          >
            New series
          </Button>
        </EmptyActions>
      </Empty>
    );
  return (
    <div className="flex flex-col gap-8">
      <Continue self={self} />
      <ListSection title="Series">
        <List navigable aria-label="Series">
          {jobs.map((job) => (
            <Row
              key={job.id}
              lead={
                <Cover
                  self={self}
                  job={job}
                  index={Math.max(0, nextOf(self, job))}
                  className="w-16 rounded-inset"
                />
              }
              title={job.topic}
              caption={captionOf(self, job)}
              chevron
              onOpen={() => self.send({ _tag: 'SeriesOpened', id: job.id })}
            />
          ))}
        </List>
      </ListSection>
    </div>
  );
}
