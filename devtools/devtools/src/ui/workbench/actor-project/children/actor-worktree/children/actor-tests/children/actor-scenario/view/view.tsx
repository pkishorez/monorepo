import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Gallery, GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { routes } from '../../../../../../../../../routes.js';
import type { WorkbenchScenarioStep } from '../../../../../../../../replica/index.js';
import { isLive, runTitle, testsIn } from '../../../../../shared/index.js';
import { PlayMenu } from '../../../../../view/shared/index.js';
import { leftRunning, STEP_TONE, stepText } from '../shared/index.js';
import type { ScenarioShape } from '../shape.js';

function Step({
  number,
  step: { name, status, problem, pictures, startedAt, endedAt },
}: {
  readonly number: number;
  readonly step: WorkbenchScenarioStep;
}) {
  return (
    <li className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center gap-3">
        <StatusDot tone={STEP_TONE[status]} />
        <h2 className="min-w-0 flex-1 text-control text-pretty">{name}</h2>
        <span className="text-caption text-muted-foreground tabular-nums">
          {stepText({ status, startedAt, endedAt })}
        </span>
      </div>
      {problem !== null && (
        <p
          role="alert"
          className="ps-5 text-label font-normal text-pretty whitespace-pre-wrap text-destructive"
        >
          {problem}
        </p>
      )}
      {pictures.length > 0 && (
        <div className="flex flex-wrap gap-3 ps-5">
          {pictures.map(({ file, browser }, at) => (
            <GalleryItem
              key={file + at}
              aria-label={`Open picture ${at + 1} of step ${number}${browser === null ? '' : `, ${browser}`}`}
              view={<img src={file} alt={name} />}
              caption={[browser, `${number}. ${name}`]
                .filter((part) => part !== null)
                .join(' · ')}
              className="flex min-w-64 flex-1 flex-col gap-1 rounded-surface text-start"
            >
              <img
                src={file}
                alt=""
                loading="lazy"
                className="aspect-8/5 w-full rounded-surface bg-muted object-contain ring-(length:--hairline) ring-border"
              />
              {browser !== null && (
                <span className="text-caption text-muted-foreground">
                  {browser}
                </span>
              )}
            </GalleryItem>
          ))}
        </div>
      )}
    </li>
  );
}

export function Body(self: ViewPropsOf<typeof ScenarioShape>) {
  const { root, props, model, send } = self;
  const test =
    testsIn(self, props.group).find(({ id }) => id === props.scenario) ?? null;
  const run = test?.run ?? null;
  const steps = run?.steps ?? [];
  const said = steps.some(({ problem }) => problem === run?.problem)
    ? null
    : (run?.problem ?? null);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name={test?.name ?? props.scenario}>
          <Page
            header={
              <Header>
                <TrailBack label={`Back to ${props.group} tests`} />
                <HeaderTitle
                  subtitle={
                    test === null
                      ? undefined
                      : `${test.section.name} · ${runTitle(test)}`
                  }
                >
                  {test?.name ?? props.scenario}
                </HeaderTitle>
                {test !== null && !isLive(test) && (
                  <PlayMenu
                    name={test.name}
                    onRebuild={() => send({ _tag: 'Played', rebuild: true })}
                  >
                    Build and play
                  </PlayMenu>
                )}
              </Header>
            }
            dock={
              test !== null && (
                <Dock bar>
                  <div className="flex gap-2 *:flex-1 md:*:flex-none">
                    {isLive(test) ? (
                      <Button
                        variant="secondary"
                        onClick={() => send({ _tag: 'Stopped' })}
                      >
                        Stop
                      </Button>
                    ) : (
                      <Button
                        onClick={() => send({ _tag: 'Played', rebuild: false })}
                      >
                        {run === null ? 'Play' : 'Play again'}
                      </Button>
                    )}
                  </div>
                </Dock>
              )
            }
          >
            <div className="flex flex-col gap-6 px-2 pt-3">
              {[model.refused, said].map(
                (problem) =>
                  problem !== null && (
                    <p
                      key={problem}
                      role="alert"
                      className="text-label font-normal text-pretty whitespace-pre-wrap text-destructive"
                    >
                      {problem}
                    </p>
                  ),
              )}
              {leftRunning(run) && (
                <p className="text-label font-normal text-pretty text-muted-foreground">
                  Its browsers are still open, as it left them.{' '}
                  <Router.Link
                    to={routes.Workbench.Worktree({
                      project: props.project,
                      worktree: props.worktree,
                    })}
                    className="rounded-inset text-foreground underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Look at them
                  </Router.Link>
                </p>
              )}
              {steps.length === 0 ? (
                <Empty>
                  <EmptyTitle>
                    {test === null ? 'Not in this worktree' : 'No steps yet'}
                  </EmptyTitle>
                  <EmptyDescription>
                    {test === null
                      ? 'Go back to see the tests there are.'
                      : 'Each step shows here with its picture as it plays.'}
                  </EmptyDescription>
                </Empty>
              ) : (
                <Gallery>
                  <ol className="flex flex-col gap-6">
                    {steps.map((step, at) => (
                      <Step key={at} number={at + 1} step={step} />
                    ))}
                  </ol>
                </Gallery>
              )}
            </div>
          </Page>
        </TrailScreen>
      </Trail>
    </div>
  );
}
