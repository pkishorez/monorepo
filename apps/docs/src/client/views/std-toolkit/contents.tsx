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
import { routes } from '../../../routes.ts';
import {
  clock,
  FilmStill,
  questionIn,
  type Topic,
} from '../shared/story/index.ts';
import { bigPicture } from './big-picture/index.ts';
import { LATER } from './later.ts';
import { MenuButton } from './menu.tsx';

function TopicTile({ topic }: { readonly topic: Topic }) {
  return (
    <Router.Link
      to={routes.StdToolkit.Topic({ topic: topic.id })}
      className="press flex flex-col gap-2.5 rounded-surface [--press-weight:0.5] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <FilmStill topic={topic} />
      <span className="flex flex-col gap-0.5 px-1">
        <span className="text-control font-semibold text-pretty">
          {questionIn(topic)}
        </span>
        <span className="text-caption text-muted-foreground tabular-nums">
          {topic.name} · {clock(topic.script.seconds)}
        </span>
      </span>
    </Router.Link>
  );
}

export function Contents() {
  return (
    <Page
      contentClassName="max-w-5xl"
      header={
        <Header className="mx-auto w-full max-w-5xl md:px-4">
          <MenuButton />
          <HeaderTitle className="md:pl-3">std-toolkit</HeaderTitle>
        </Header>
      }
    >
      <p className="max-w-prose pt-2 text-lede text-pretty">
        The database side of your app, which looks after itself.
      </p>
      <ListSection title="Big picture" className="pt-4">
        <ol className="grid grid-cols-2 gap-x-4 gap-y-7 pt-2 @3xl/page:grid-cols-3 @3xl/page:gap-x-6 @3xl/page:gap-y-9">
          {bigPicture.map((topic) => (
            <li key={topic.id}>
              <TopicTile topic={topic} />
            </li>
          ))}
        </ol>
      </ListSection>
      <ListSection title="To do" className="pt-4">
        <List card>
          {LATER.map(({ name, about }) => (
            <ListItem key={name}>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>{name}</ListTitle>
                  <ListCaption>{about}</ListCaption>
                </ListText>
              </div>
            </ListItem>
          ))}
        </List>
      </ListSection>
    </Page>
  );
}
