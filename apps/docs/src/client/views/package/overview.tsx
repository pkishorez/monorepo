import { PlayIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import { MenuButton } from '../shared/menu/index.ts';
import type { Package } from '../shared/packages/index.ts';
import { clock, FilmStill, type Lesson } from '../shared/story/index.ts';
import { lessonsIn, partsIn } from './parts.ts';

function LessonTile({
  name,
  number,
  lesson,
}: {
  readonly name: string;
  readonly number: number;
  readonly lesson: Lesson;
}) {
  return (
    <Router.Link
      to={routes.Package.Lesson({ name, lesson: lesson.id })}
      className="press flex flex-col gap-2.5 rounded-surface [--press-weight:0.5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <FilmStill lesson={lesson} />
      <span className="flex flex-col gap-0.5 px-1">
        <span className="text-control font-semibold text-pretty">
          {number}. {lesson.asks}
        </span>
        <span className="text-caption text-muted-foreground tabular-nums">
          {lesson.name} · {clock(lesson.script.seconds)}
        </span>
      </span>
    </Router.Link>
  );
}

export function Overview({
  shown: { name, about },
}: {
  readonly shown: Package;
}) {
  const parts = partsIn(name);
  const [first] = lessonsIn(name);
  const later = parts.filter(({ lessons }) => lessons.length === 0);
  return (
    <Page
      contentClassName="max-w-5xl"
      header={
        <Header className="mx-auto w-full max-w-5xl md:px-4">
          <MenuButton />
          <HeaderTitle className="md:pl-3">{name}</HeaderTitle>
        </Header>
      }
    >
      <div className="flex flex-col items-start gap-4 pt-2">
        <p className="max-w-prose text-lede text-pretty">{about}</p>
        {first && (
          <Button
            render={
              <Router.Link
                to={routes.Package.Lesson({ name, lesson: first.id })}
              />
            }
          >
            <PlayIcon aria-hidden />
            Start with lesson 1
          </Button>
        )}
      </div>
      {parts
        .filter(({ lessons }) => lessons.length > 0)
        .map((part) => (
          <ListSection key={part.name} title={part.name} className="pt-4">
            <ol className="grid grid-cols-2 gap-x-4 gap-y-7 pt-2 @3xl/page:grid-cols-3 @3xl/page:gap-x-6 @3xl/page:gap-y-9">
              {part.lessons.map((lesson, i) => (
                <li key={lesson.id}>
                  <LessonTile name={name} number={i + 1} lesson={lesson} />
                </li>
              ))}
            </ol>
          </ListSection>
        ))}
      <ListSection title="To do" className="pt-4">
        <List card>
          {later.map((part) => (
            <ListItem key={part.name}>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>{part.name}</ListTitle>
                  <ListCaption>{part.about}</ListCaption>
                </ListText>
              </div>
            </ListItem>
          ))}
        </List>
      </ListSection>
    </Page>
  );
}
