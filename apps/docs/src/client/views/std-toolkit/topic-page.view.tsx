import { useCallback, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, LayoutGridIcon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { useSidebarState } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import {
  answersIn,
  FilmPlayer,
  questionIn,
  type Topic,
} from '../shared/story/index.ts';
import { TopicPage } from './actor.ts';
import { bigPicture } from './big-picture/index.ts';
import { MenuButton } from './menu.tsx';

function Neighbours({
  before,
  after,
  isOver,
}: {
  readonly before: Topic | undefined;
  readonly after: Topic | undefined;
  readonly isOver: boolean;
}) {
  return (
    <nav aria-label="Topics" className="flex items-center gap-2">
      {before && (
        <Button
          variant="secondary"
          aria-label={`Previous: ${before.name}`}
          render={
            <Router.Link to={routes.StdToolkit.Topic({ topic: before.id })} />
          }
        >
          <ArrowLeftIcon aria-hidden />
          Previous
        </Button>
      )}
      <Button
        variant={isOver ? 'primary' : 'secondary'}
        aria-label={after ? `Next: ${after.name}` : 'All topics'}
        className="ml-auto"
        render={
          <Router.Link
            to={
              after
                ? routes.StdToolkit.Topic({ topic: after.id })
                : routes.StdToolkit()
            }
          />
        }
      >
        {after ? `Next: ${after.name}` : 'All topics'}
        {after ? (
          <ArrowRightIcon aria-hidden />
        ) : (
          <LayoutGridIcon aria-hidden />
        )}
      </Button>
    </nav>
  );
}

function Watching({ topic }: { readonly topic: Topic }) {
  const { open } = useSidebarState();
  const [isOver, setIsOver] = useState(false);
  const finish = useCallback(() => setIsOver(true), []);
  const at = bigPicture.indexOf(topic);
  return (
    <Page
      contentClassName="max-w-5xl"
      header={
        <Header className="mx-auto w-full max-w-5xl md:px-4">
          <MenuButton />
          <Button
            variant="ghost"
            size="icon"
            aria-label="All topics"
            render={<Router.Link to={routes.StdToolkit()} />}
          >
            <ArrowLeftIcon aria-hidden />
          </Button>
          <HeaderTitle
            subtitle={`Big picture · ${at + 1} of ${bigPicture.length}`}
          >
            {topic.name}
          </HeaderTitle>
        </Header>
      }
    >
      <article className="mx-auto flex w-full max-w-[max(28rem,calc((100dvh-15rem)*16/9))] flex-col gap-3 pt-2">
        <FilmPlayer topic={topic} isHidden={open} onOver={finish} />
        <Neighbours
          before={bigPicture[at - 1]}
          after={bigPicture[at + 1]}
          isOver={isOver}
        />
        <div className="flex max-w-prose flex-col gap-3 pt-5">
          <h2 className="text-screen text-balance">{questionIn(topic)}</h2>
          {answersIn(topic).map((answer) => (
            <p key={answer} className="text-body text-pretty">
              {answer}
            </p>
          ))}
        </div>
      </article>
    </Page>
  );
}

export default View.make(TopicPage, ({ props }) => {
  const topic = bigPicture.find(({ id }) => id === props.topic);
  return topic ? (
    <Watching topic={topic} />
  ) : (
    <p className="p-6 text-lede">Nothing here.</p>
  );
});
