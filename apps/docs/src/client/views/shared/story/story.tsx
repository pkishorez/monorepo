import { type ReactNode, useId } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  MenuIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import {
  Sidebar,
  SidebarContent,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { GestureZone } from '@kestack/use-gesture';
import { Header } from '../frame/index.ts';
import type { Line, Script } from './film.ts';
import { lineNamed, type Page } from './telling.ts';
import { useNight } from './use-night.ts';
import { type Story, useStory } from './use-story.ts';

const plain = (text: string) => text.replaceAll('*', '');

const answersTo = ({ pages, script }: Story, i: number) => {
  const [asked, next] = [pages[i], pages[i + 1]].map(
    (page) => page && lineNamed(script, page.asks),
  );
  return script.lines.filter(
    ({ at }) => at > asked!.at && at < (next?.at ?? Infinity),
  );
};

function Told({
  id,
  question,
  answers,
}: {
  readonly id: string;
  readonly question: Line;
  readonly answers: readonly Line[];
}) {
  return (
    <section id={id} className="h-full snap-start snap-always">
      <div className="sr-only">
        <h2>{plain(question.text)}</h2>
        {answers.map((line) => (
          <p key={line.id}>{plain(line.text)}</p>
        ))}
      </div>
    </section>
  );
}

function Contents({
  pages,
  current,
  later,
  onGo,
}: {
  readonly pages: readonly Page[];
  readonly current: number;
  readonly later: readonly string[];
  readonly onGo: (page: number) => void;
}) {
  return (
    <nav aria-label="Chapters" className="flex flex-col gap-7">
      <SidebarSection title="Big picture">
        {pages.map(({ id, name }, i) => (
          <SidebarLink
            key={id}
            href={`#${id}`}
            current={i === current}
            onClick={(event) => {
              event.preventDefault();
              onGo(i);
            }}
          >
            {name}
          </SidebarLink>
        ))}
      </SidebarSection>
      {later.map((name) => (
        <p
          key={name}
          className="flex items-baseline justify-between px-2 text-label font-semibold text-muted-foreground"
        >
          {name}
          <span className="text-caption font-normal">To do</span>
        </p>
      ))}
    </nav>
  );
}

function Next({
  question,
  icon: Arrow,
  isShown,
  onGo,
}: {
  readonly question: string;
  readonly icon: LucideIcon;
  readonly isShown: boolean;
  readonly onGo: () => void;
}) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: isShown ? 1 : 0 }}
      transition={{ duration: isShown ? 0.4 : 0.15, ease: 'easeInOut' }}
      inert={!isShown}
      className="absolute inset-x-0 bottom-0 z-10 flex justify-center pb-[max(env(safe-area-inset-bottom),--spacing(2))] md:justify-end md:px-6 md:pb-4"
    >
      <Button onClick={onGo}>
        <span className="flex items-center gap-2">
          {question}
          <Arrow aria-hidden />
        </span>
      </Button>
    </motion.div>
  );
}

const nextQuestion = ({ pages, script }: Story, page: number) => {
  const next: Page | undefined = pages[page + 1];
  return next
    ? {
        text: lineNamed(script, next.asks).text,
        page: page + 1,
        icon: ArrowDownIcon,
      }
    : { text: 'From the start', page: 0, icon: ArrowUpIcon };
};

const openingLines = (script: Script, pages: readonly Page[]) =>
  pages.map(({ asks }) => lineNamed(script, asks));

export function StoryPage({
  title,
  story,
  later,
}: {
  readonly title: string;
  readonly story: Story;
  readonly later: readonly string[];
}): ReactNode {
  const { night, style } = useNight();
  const { refs, page, isTold, isListening, goTo, listen } = useStory(
    story,
    night,
  );
  const heading = useId();
  const { pages, script } = story;
  const questions = openingLines(script, pages);
  const next = nextQuestion(story, page);
  return (
    <motion.div
      style={style}
      className="calm flex h-svh flex-col bg-background text-foreground"
    >
      <GestureZone className="flex min-h-0 flex-1 flex-col">
        <Sidebar breakpoint="lg">
          <Header
            className="shrink-0 max-lg:pl-2"
            start={
              <SidebarTrigger
                aria-label="Chapters"
                render={<Button variant="ghost" size="icon" />}
              >
                <MenuIcon />
              </SidebarTrigger>
            }
          >
            <Button
              variant="ghost"
              aria-pressed={isListening}
              onClick={() => listen(!isListening)}
            >
              <span className="flex items-center gap-2">
                {isListening ? (
                  <VolumeXIcon aria-hidden />
                ) : (
                  <Volume2Icon aria-hidden />
                )}
                {isListening ? 'Stop' : 'Listen'}
              </span>
            </Button>
          </Header>
          <div className="flex min-h-0 flex-1">
            <SidebarPanel
              aria-label="Chapters"
              className="lg:w-64 lg:shrink-0 lg:border-r-0"
            >
              <div
                data-sidebar-scroll
                className="flex flex-col gap-6 overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),--spacing(6))] pb-8 lg:px-6 lg:pt-4"
              >
                <p className="px-2 text-lede font-semibold">{title}</p>
                <Contents
                  pages={pages}
                  current={page}
                  later={later}
                  onGo={goTo}
                />
              </div>
            </SidebarPanel>
            <SidebarContent className="flex-1">
              <main
                ref={refs.room}
                aria-labelledby={heading}
                className="relative min-h-0 flex-1 overflow-hidden bg-(--hot) lg:rounded-tl-surface"
              >
                <h1 id={heading} className="sr-only">
                  {title}, the big picture
                </h1>
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 grid place-items-center select-none"
                >
                  <div ref={refs.stage} className="relative isolate" />
                </div>
                <div
                  ref={refs.cover}
                  aria-hidden
                  className="pointer-events-none invisible absolute inset-0 z-20 bg-(--hot) will-change-transform"
                />
                <div
                  ref={refs.scroller}
                  tabIndex={0}
                  role="region"
                  aria-label="The story"
                  className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none [scrollbar-width:none]"
                >
                  {pages.map(({ id }, i) => (
                    <Told
                      key={id}
                      id={id}
                      question={questions[i]!}
                      answers={answersTo(story, i)}
                    />
                  ))}
                </div>
                <Next
                  question={next.text}
                  icon={next.icon}
                  isShown={isTold}
                  onGo={() => goTo(next.page)}
                />
              </main>
            </SidebarContent>
          </div>
        </Sidebar>
      </GestureZone>
      <audio ref={refs.voice} src={story.voice} preload="metadata" />
    </motion.div>
  );
}
