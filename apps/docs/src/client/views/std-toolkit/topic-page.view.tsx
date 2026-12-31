import { useCallback, useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, LayoutGridIcon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { useSidebarState } from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import { Story, type Topic, WatchOrRead } from '../shared/story/index.ts';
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
        {after ? (
          <span>
            Next
            <span className="hidden @md/page:inline">: {after.name}</span>
          </span>
        ) : (
          'All topics'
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

function Answer({ topic }: { readonly topic: Topic }) {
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
            render={<Router.Link to={routes.StdToolkit()} />}
          >
            <ArrowLeftIcon aria-hidden />
            All topics
          </Button>
          <HeaderActions className="mr-3 ml-auto">
            <WatchOrRead />
          </HeaderActions>
        </Header>
      }
    >
      <article className="mx-auto flex w-full max-w-[max(28rem,calc((100dvh-19rem)*16/9))] flex-col gap-4 pt-2">
        <header className="flex flex-col gap-1">
          <p className="text-caption text-muted-foreground tabular-nums">
            {topic.name} · {at + 1} of {bigPicture.length}
          </p>
          <h1 className="text-screen text-balance">{topic.asks}</h1>
        </header>
        <Story topic={topic} isHidden={open} onOver={finish} />
        <Neighbours
          before={bigPicture[at - 1]}
          after={bigPicture[at + 1]}
          isOver={isOver}
        />
      </article>
    </Page>
  );
}

export default View.make(TopicPage, ({ props }) => {
  const topic = bigPicture.find(({ id }) => id === props.topic);
  return topic ? (
    <Answer topic={topic} />
  ) : (
    <p className="p-6 text-lede">Nothing here.</p>
  );
});
