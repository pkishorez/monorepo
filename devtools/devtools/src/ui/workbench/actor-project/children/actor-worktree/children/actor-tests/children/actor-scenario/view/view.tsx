import type { ViewPropsOf } from '@kestack/kabuki/react/types';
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
import { cn } from '@kestack/web-platform/ui/foundations';
import type { WorkbenchScenarioStep } from '../../../../../../../../replica/index.js';
import { isLive, runTitle, testsIn } from '../../../../../shared/index.js';
import {
  FramedPicture,
  frameShape,
  PlayMenu,
} from '../../../../../view/shared/index.js';
import { STEP_TONE, stepText } from '../shared/index.js';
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
        <span
          aria-hidden
          className="w-4 text-control text-muted-foreground tabular-nums"
        >
          {number}
        </span>
        <h2 className="min-w-0 flex-1 text-control text-pretty">{name}</h2>
        <StatusDot tone={STEP_TONE[status]} />
        <span className="text-caption text-muted-foreground tabular-nums">
          {stepText({ status, startedAt, endedAt })}
        </span>
      </div>
      {problem !== null && (
        <p
          role="alert"
          className="ps-7 text-label font-normal text-pretty whitespace-pre-wrap text-destructive"
        >
          {problem}
        </p>
      )}
      {pictures.length > 0 && (
        <div className="flex items-start gap-4 ps-7">
          {pictures.map((picture, at) => (
            <figure
              key={picture.file + at}
              style={{ flexGrow: frameShape(picture.kind) }}
              className={cn(
                'flex min-w-0 basis-0 flex-col gap-2',
                picture.kind === 'Safari' && 'max-w-56',
              )}
            >
              <GalleryItem
                aria-label={`Open picture ${at + 1} of step ${number}${picture.browser === null ? '' : `, ${picture.browser}`}`}
                caption={[picture.browser, `${number}. ${name}`]
                  .filter((part) => part !== null)
                  .join(' · ')}
              >
                <FramedPicture picture={picture} />
              </GalleryItem>
              {picture.browser !== null && (
                <figcaption className="text-center text-caption text-muted-foreground">
                  {picture.browser}
                </figcaption>
              )}
            </figure>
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
                    onPlay={(how) => send({ _tag: 'Played', ...how })}
                  />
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
                        onClick={() =>
                          send({
                            _tag: 'Played',
                            rebuild: false,
                            keepOpen: false,
                          })
                        }
                      >
                        {run === null ? 'Play' : 'Play again'}
                      </Button>
                    )}
                  </div>
                </Dock>
              )
            }
          >
            <div className="flex flex-col gap-8 px-2 pt-3">
              {test !== null && (
                <p className="max-w-[65ch] text-body text-pretty text-muted-foreground">
                  {test.about}
                </p>
              )}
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
                  <ol className="flex flex-col gap-10">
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
