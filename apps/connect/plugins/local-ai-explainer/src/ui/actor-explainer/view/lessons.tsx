import { List } from '@kestack/web-platform/ui/blocks/list';
import { available, lessonLineOf, type Job } from '../logic/shared/index.ts';
import { Cover } from './cover.tsx';
import type { Self } from './props.ts';
import { Row } from './row.tsx';

export function Lessons({
  self,
  job,
  playing,
}: {
  readonly self: Self;
  readonly job: Job;
  readonly playing: number | null;
}) {
  return (
    <List navigable aria-label="Lessons">
      {job.lessons.map(({ title, url }, index) => (
        <Row
          key={index}
          lead={
            <Cover
              self={self}
              job={job}
              index={index}
              className="w-16 rounded-inset"
            />
          }
          title={title}
          caption={
            index === playing ? 'Playing' : lessonLineOf(self, job, index)
          }
          current={index === playing}
          chevron={false}
          onOpen={
            url && index !== playing && available(self, url)
              ? () =>
                  self.send({ _tag: 'LessonOpened', id: job.id, lesson: index })
              : null
          }
        />
      ))}
    </List>
  );
}
