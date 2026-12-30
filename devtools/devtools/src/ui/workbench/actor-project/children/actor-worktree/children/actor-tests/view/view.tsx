import { useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { ListChevron } from '@kestack/web-platform/ui/blocks/list';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../../../routes.js';
import {
  fakeAppsIn,
  isLive,
  placeIn,
  runStatus,
  runTitle,
  testSections,
  testsIn,
  testsSummary,
  testsUnreadable,
} from '../../../shared/index.js';
import type { FakeApp, Test, TestSection } from '../../../shared/index.js';
import {
  PlayMenu,
  Row,
  ROW_LINK,
  ROW_TEXT,
  RowText,
} from '../../../view/shared/index.js';
import type { TestsShape } from '../shape.js';

type Self = ViewPropsOf<typeof TestsShape>;

function TestRow({
  test,
  shown,
  props: { project, worktree, group },
  send,
}: Pick<Self, 'props' | 'send'> & {
  readonly test: Test;
  readonly shown: string | null;
}) {
  const { id, name, run } = test;
  const isShown = shown === id;
  const title = runTitle(test);
  const endedAt = isLive(test) ? null : (run?.endedAt ?? null);
  return (
    <Row
      isShown={isShown}
      text={
        <Router.Link
          to={routes.Workbench.Worktree.Tests.Scenario({
            project,
            worktree,
            group,
            scenario: id,
          })}
          aria-current={isShown ? 'page' : undefined}
          aria-label={`Open ${name}, ${title}`}
          className={cn(ROW_TEXT, ROW_LINK)}
        >
          <RowText
            tone={runStatus(test).tone}
            title={name}
            caption={
              endedAt === null ? title : `${title} · ${freshness(endedAt)}`
            }
          />
        </Router.Link>
      }
      action={
        !isLive(test) && (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Play ${name}`}
            className="text-muted-foreground"
            onClick={() =>
              send({ _tag: 'Played', scenarios: [id], rebuild: false })
            }
          >
            Play
          </Button>
        )
      }
    />
  );
}

function OnFakes({
  apps,
  props: { project, worktree },
}: Pick<Self, 'props'> & { readonly apps: ReadonlyArray<FakeApp> }) {
  return (
    <section aria-label="On fakes" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 px-2">
        <h2 className="text-lede font-semibold">On fakes</h2>
        <p className="max-w-[65ch] text-caption text-pretty text-muted-foreground">
          Play the Scenes and Moves of an app that is open here.
        </p>
      </div>
      <ul className="flex flex-col gap-0.5 rounded-card p-1 ring-(length:--hairline) ring-border">
        {apps.map(({ session, title, instance, browser }) => (
          <li key={session}>
            <Row
              text={
                <Router.Link
                  to={
                    browser === null
                      ? routes.Workbench.Worktree.Instance.Kabuki({
                          project,
                          worktree,
                          instance,
                          session,
                          tab: 'play',
                        })
                      : routes.Workbench.Worktree.Browser.Kabuki({
                          project,
                          worktree,
                          instance,
                          browser,
                          tab: 'play',
                        })
                  }
                  aria-label={`Play the Scenes and Moves of ${title}`}
                  className={cn(ROW_TEXT, ROW_LINK)}
                >
                  <RowText
                    tone="ready"
                    title={title}
                    caption="Scenes and Moves"
                  />
                </Router.Link>
              }
              action={<ListChevron />}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Section({
  number,
  section: { id, name, about, tests },
  shown,
  props,
  send,
}: Pick<Self, 'props' | 'send'> & {
  readonly number: number;
  readonly section: TestSection;
  readonly shown: string | null;
}) {
  const heading = useId();
  const { tone, text } = testsSummary(tests);
  return (
    <section aria-labelledby={heading} className="flex flex-col gap-3">
      <div className="flex items-start gap-3 px-2">
        <span
          aria-hidden
          className="w-4 text-lede text-muted-foreground tabular-nums"
        >
          {number}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id={heading} className="text-lede font-semibold">
            {name}
          </h2>
          <p className="max-w-[65ch] text-caption text-pretty text-muted-foreground">
            {about}
          </p>
        </div>
        {!tests.some(isLive) && (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Play all of ${name}`}
            className="-mt-1 text-muted-foreground"
            onClick={() =>
              send({
                _tag: 'Played',
                scenarios: [`${props.group}/${id}`],
                rebuild: false,
              })
            }
          >
            Play
          </Button>
        )}
      </div>
      <ul className="ms-7 flex flex-col gap-0.5 rounded-card p-1 ring-(length:--hairline) ring-border">
        {tests.map((test) => (
          <li key={test.id}>
            <TestRow test={test} shown={shown} props={props} send={send} />
          </li>
        ))}
      </ul>
      <p
        className={cn(
          'ms-7 px-3 text-caption text-muted-foreground tabular-nums',
          tone === 'failed' && 'text-destructive',
        )}
      >
        {text}
      </p>
    </section>
  );
}

export function Body(self: Self) {
  const { root, model, props, data, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const open = route?._tag === 'Workbench' ? route.child?.child : null;
  const shown =
    open?._tag === 'Tests' ? (open.child?.params.scenario ?? null) : null;
  const onFakes = fakeAppsIn(self, placeIn(self), props.group);
  const tests = testsIn(self, props.group);
  const title = `${props.group} tests`;
  const playAll = (rebuild: boolean) =>
    send({ _tag: 'Played', scenarios: tests.map(({ id }) => id), rebuild });
  const unreadable = testsUnreadable(self);
  const isLoading = data.scenarios.value._tag === 'Pending';
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name={title}>
          <Page
            header={
              <Header>
                <TrailBack label={`Back to ${props.worktree}`} />
                <HeaderTitle
                  subtitle={
                    tests.length === 0 ? undefined : testsSummary(tests).text
                  }
                >
                  {title}
                </HeaderTitle>
                {tests.length > 0 && !tests.some(isLive) && (
                  <PlayMenu name={title} onRebuild={() => playAll(true)}>
                    Build and play all
                  </PlayMenu>
                )}
              </Header>
            }
            dock={
              tests.length > 0 && (
                <Dock bar>
                  {tests.some(isLive) ? (
                    <Button
                      variant="secondary"
                      onClick={() => send({ _tag: 'Stopped' })}
                    >
                      Stop
                    </Button>
                  ) : (
                    <Button onClick={() => playAll(false)}>Play all</Button>
                  )}
                </Dock>
              )
            }
          >
            <div className="flex flex-col gap-8 pt-3">
              {unreadable !== null && (
                <div
                  role="alert"
                  className="flex flex-col items-start gap-3 px-2"
                >
                  <p className="text-control">Couldn’t read the tests.</p>
                  <div className="w-full min-w-0">
                    <Code>{unreadable}</Code>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => send({ _tag: 'CheckedAgain' })}
                  >
                    Check again
                  </Button>
                </div>
              )}
              {model.refused !== null && (
                <p
                  role="alert"
                  className="px-2 text-label font-normal text-destructive"
                >
                  {model.refused}
                </p>
              )}
              {isLoading && (
                <div aria-busy className="flex flex-col gap-5 px-2 pt-3">
                  {[0, 1, 2].map((key) => (
                    <Skeleton key={key} className="h-5 w-40" />
                  ))}
                </div>
              )}
              {onFakes.length > 0 && <OnFakes apps={onFakes} props={props} />}
              {!isLoading &&
                unreadable === null &&
                tests.length + onFakes.length === 0 && (
                  <Empty>
                    <EmptyTitle>No tests</EmptyTitle>
                    <EmptyDescription>
                      Give {props.group} a file of Scenarios in this worktree’s
                      workbench.ts and they show here. So does an app open on
                      fakes, with its Scenes and Moves.
                    </EmptyDescription>
                  </Empty>
                )}
              {tests.length > 0 && (
                <>
                  {testSections(tests).map((section, at) => (
                    <Section
                      key={section.id}
                      number={at + 1}
                      section={section}
                      shown={shown}
                      props={props}
                      send={send}
                    />
                  ))}
                  <p className="px-2 text-caption text-pretty text-muted-foreground">
                    They play on the apps that run here, as people of their own.
                    Each part plays at once, one after another.
                  </p>
                </>
              )}
            </div>
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'Returned' })}>
          {shown !== null && <Router.Outlet />}
        </TrailNext>
      </Trail>
    </div>
  );
}
