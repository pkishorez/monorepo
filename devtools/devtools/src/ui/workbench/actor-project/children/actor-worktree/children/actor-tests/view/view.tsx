import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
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
  isLive,
  runStatus,
  runTitle,
  testsIn,
  testsSummary,
  testsUnreadable,
} from '../../../shared/index.js';
import type { Test } from '../../../shared/index.js';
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

export function Body(self: Self) {
  const { root, model, props, data, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const open = route?._tag === 'Workbench' ? route.child?.child : null;
  const shown =
    open?._tag === 'Tests' ? (open.child?.params.scenario ?? null) : null;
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
            <div className="flex flex-col gap-6 pt-3">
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
              {!isLoading && unreadable === null && tests.length === 0 && (
                <Empty>
                  <EmptyTitle>No tests</EmptyTitle>
                  <EmptyDescription>
                    Give {props.group} a folder of Scenarios in this worktree’s
                    workbench.ts and they show here.
                  </EmptyDescription>
                </Empty>
              )}
              {tests.length > 0 && (
                <>
                  <ul className="-me-2 flex flex-col gap-0.5">
                    {tests.map((test) => (
                      <li key={test.id}>
                        <TestRow
                          test={test}
                          shown={shown}
                          props={props}
                          send={send}
                        />
                      </li>
                    ))}
                  </ul>
                  <p className="px-2 text-caption text-pretty text-muted-foreground">
                    They play on the apps that run here, as people of their own.
                    An app starts again only when its code changed.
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
