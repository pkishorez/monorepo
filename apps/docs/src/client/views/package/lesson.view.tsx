import { useCallback, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, LayoutGridIcon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { useSidebarState } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import { MenuButton } from '../shared/menu/index.ts';
import { type Lesson, Story, WatchOrRead } from '../shared/story/index.ts';
import { LessonPage } from './actor.ts';
import { partsIn } from './parts.ts';

function Neighbours({
  name,
  before,
  after,
  isOver,
}: {
  readonly name: string;
  readonly before: Lesson | undefined;
  readonly after: Lesson | undefined;
  readonly isOver: boolean;
}) {
  return (
    <nav aria-label="Lessons" className="flex items-center gap-2">
      {before && (
        <Button
          variant="secondary"
          aria-label={`Previous: ${before.name}`}
          render={
            <Router.Link
              to={routes.Package.Lesson({ name, lesson: before.id })}
            />
          }
        >
          <ArrowLeftIcon aria-hidden />
          Previous
        </Button>
      )}
      <Button
        variant={isOver ? 'primary' : 'secondary'}
        aria-label={after ? `Next: ${after.name}` : 'All lessons'}
        className="ml-auto"
        render={
          <Router.Link
            to={
              after
                ? routes.Package.Lesson({ name, lesson: after.id })
                : routes.Package({ name })
            }
          />
        }
      >
        {after ? (
          <span>
            Next
            <span className="hidden @md/page:inline">: {after.name}</span>
          </span>
        ) : (
          'All lessons'
        )}
        {after ? (
          <ArrowRightIcon aria-hidden />
        ) : (
          <LayoutGridIcon aria-hidden />
        )}
      </Button>
    </nav>
  );
}

function Answer({
  name,
  part,
  lesson,
}: {
  readonly name: string;
  readonly part: ReturnType<typeof partsIn>[number];
  readonly lesson: Lesson;
}) {
  const { open } = useSidebarState();
  const [isOver, setIsOver] = useState(false);
  const finish = useCallback(() => setIsOver(true), []);
  const at = part.lessons.indexOf(lesson);
  return (
    <Page
      contentClassName="max-w-5xl"
      header={
        <Header className="mx-auto w-full max-w-5xl md:px-4">
          <MenuButton />
          <Button
            variant="ghost"
            render={<Router.Link to={routes.Package({ name })} />}
          >
            <ArrowLeftIcon aria-hidden />
            All lessons
          </Button>
          <HeaderActions className="mr-3 ml-auto">
            <WatchOrRead />
          </HeaderActions>
        </Header>
      }
    >
      <article className="mx-auto flex w-full max-w-[max(28rem,calc((100dvh-22rem)*16/9))] flex-col gap-4 pt-2">
        <header className="flex flex-col gap-1">
          <p className="text-caption text-muted-foreground tabular-nums">
            {part.name} · Lesson {at + 1} of {part.lessons.length}
          </p>
          <h1 className="text-screen text-balance">{lesson.asks}</h1>
        </header>
        <Story lesson={lesson} isHidden={open} onOver={finish} />
        <Neighbours
          name={name}
          before={part.lessons[at - 1]}
          after={part.lessons[at + 1]}
          isOver={isOver}
        />
      </article>
    </Page>
  );
}

export default View.make(LessonPage, ({ props: { name, lesson: id } }) => {
  for (const part of partsIn(name)) {
    const lesson = part.lessons.find((one) => one.id === id);
    if (lesson)
      return <Answer key={id} name={name} part={part} lesson={lesson} />;
  }
  return <p className="p-6 text-lede">Nothing here.</p>;
});
