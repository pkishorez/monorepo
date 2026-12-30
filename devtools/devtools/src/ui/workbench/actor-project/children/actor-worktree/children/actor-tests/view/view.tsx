import { PlayIcon } from 'lucide-react';
import { useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { ListChevron, ListDot } from '@kestack/web-platform/ui/blocks/list';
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
import type { WorkbenchScenarioStep } from '../../../../../../replica/index.js';
import {
  fakeAppsIn,
  isLive,
  lastPictures,
  placeIn,
  playSpan,
  runSpan,
  runStatus,
  runTitle,
  testSections,
  testsIn,
  testsSummary,
  testsUnreadable,
} from '../../../shared/index.js';
import type { FakeApp, Test, TestSection } from '../../../shared/index.js';
import {
  FramedPicture,
  frameShape,
  IconAction,
  PlayMenu,
  PlayTime,
  Row,
  ROW_LINK,
  ROW_TEXT,
  RowText,
} from '../../../view/shared/index.js';
import type { TestsShape } from '../shape.js';

type Self = ViewPropsOf<typeof TestsShape>;

function Thumbnail({
  pictures,
}: {
  readonly pictures: WorkbenchScenarioStep['pictures'];
}) {
  return (
    <span
      aria-hidden
      className="flex h-10 w-16 shrink-0 items-center justify-center gap-1"
    >
      {pictures.length === 0 ? (
        <span className="size-full rounded-inset bg-muted/50" />
      ) : (
        pictures.map((picture, at) => (
          <span
            key={picture.file + at}
            style={{ flexGrow: frameShape(picture.kind) }}
            className={cn(
              'min-w-0 basis-0',
              picture.kind === 'Safari' && 'max-w-6',
            )}
          >
            <FramedPicture picture={picture} />
          </span>
        ))
      )}
    </span>
  );
}

const AS_USUAL = { rebuild: false, keepOpen: false };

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
  const { tone, text } = runStatus(test);
  const isPlain = run === null || run.status === 'Passed';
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
          aria-label={`Open ${name}, ${runTitle(test)}`}
          className={cn(ROW_TEXT, ROW_LINK, 'py-1.5')}
        >
          <ListDot tone={tone} />
          <Thumbnail pictures={lastPictures(test)} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-control font-medium text-pretty">{name}</span>
            {!isPlain && (
              <span
                className={cn(
                  'truncate text-caption text-muted-foreground',
                  run.status === 'Failed' && 'text-destructive',
                )}
              >
                {text}
              </span>
            )}
          </span>
        </Router.Link>
      }
      end={<PlayTime span={runSpan(test)} />}
      action={
        isLive(test) ? (
          <span aria-hidden className="size-8" />
        ) : (
          <IconAction
            label={`Play ${name}`}
            Icon={PlayIcon}
            onPress={() =>
              send({ _tag: 'Played', scenarios: [id], ...AS_USUAL })
            }
          />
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
    <section aria-label="On fakes">
      <h2 className="flex min-h-row items-center text-caption font-medium text-muted-foreground">
        On fakes
      </h2>
      <ul className="-mx-2">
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
                  <RowText tone="ready" title={title} note="Scenes and Moves" />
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
  section: { id, name, about, tests },
  shown,
  props,
  send,
}: Pick<Self, 'props' | 'send'> & {
  readonly section: TestSection;
  readonly shown: string | null;
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex flex-col gap-1">
      <div className="-me-2 flex items-center gap-1 pe-1">
        <div className="min-w-0 flex-1">
          <h2 id={heading} className="text-control font-semibold">
            {name}
          </h2>
          <p className="text-caption text-pretty text-muted-foreground">
            {about}
          </p>
        </div>
        <span className="shrink-0 text-caption text-muted-foreground">
          <PlayTime span={playSpan(tests)} />
        </span>
        {tests.some(isLive) ? (
          <span aria-hidden className="size-8" />
        ) : (
          <IconAction
            label={`Play all of ${name}`}
            Icon={PlayIcon}
            onPress={() =>
              send({
                _tag: 'Played',
                scenarios: [`${props.group}/${id}`],
                ...AS_USUAL,
              })
            }
          />
        )}
      </div>
      <ul className="-mx-2">
        {tests.map((test) => (
          <li key={test.id}>
            <TestRow test={test} shown={shown} props={props} send={send} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Played({ tests }: { readonly tests: ReadonlyArray<Test> }) {
  const span = playSpan(tests);
  return (
    <span className="tabular-nums">
      {testsSummary(tests).text}
      {span !== null && (
        <>
          {' · '}
          <PlayTime span={span} />
        </>
      )}
      {span !== null && span.to !== null && (
        <>
          {' · '}
          <Freshness at={span.to} />
        </>
      )}
    </span>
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
  const playAll = (how: typeof AS_USUAL) =>
    send({ _tag: 'Played', scenarios: tests.map(({ id }) => id), ...how });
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
                    tests.length === 0 ? undefined : <Played tests={tests} />
                  }
                >
                  {title}
                </HeaderTitle>
                {tests.length > 0 && !tests.some(isLive) && (
                  <PlayMenu name={title} onPlay={playAll} />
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
                    <Button onClick={() => playAll(AS_USUAL)}>Play all</Button>
                  )}
                </Dock>
              )
            }
          >
            <div className="flex flex-col gap-7 pt-3">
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
              {testSections(tests).map((section) => (
                <Section
                  key={section.id}
                  section={section}
                  shown={shown}
                  props={props}
                  send={send}
                />
              ))}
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
