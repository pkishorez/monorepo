import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { ImagesIcon } from 'lucide-react';

import { Bar, Problem } from '../../../../../view/shared/index.js';
import { progressOf, seenOf, type ShotsShape } from '../logic/shared/index.js';
import { AddressDialog } from './address.js';
import { Output } from './output.js';
import { Pictures } from './pictures.js';

type BodyProps = ViewPropsOf<typeof ShotsShape>;

export function Body(self: BodyProps) {
  const { root, model, send } = self;
  const { onDisk, stories, problem, waiting } = seenOf(self);
  const taken = stories.length > 0;
  const progress = progressOf(model);
  const output = stories.find(({ id }) => id === model.output);
  return (
    <section {...root} aria-label="Pictures" className="h-full min-h-0">
      <Page
        header={
          <Bar
            back={{
              label: `Back to ${model.name}`,
              go: () => send({ _tag: 'Left' }),
            }}
          >
            <HeaderTitle subtitle={model.name}>Pictures</HeaderTitle>
            {taken ? (
              <SegmentedControl
                size="sm"
                aria-label="Which screen"
                className="mr-2 shrink-0"
                value={model.size}
                onValueChange={(size) => {
                  if (size !== null) send({ _tag: 'SizeChosen', size });
                }}
              >
                <SegmentedControlItem value="mobile">
                  Phone
                </SegmentedControlItem>
                <SegmentedControlItem value="desktop">
                  Desktop
                </SegmentedControlItem>
              </SegmentedControl>
            ) : null}
          </Bar>
        }
        dock={
          waiting || problem !== null || !onDisk ? null : (
            <Dock
              reason={
                progress === null || progress.of === 0
                  ? undefined
                  : `${progress.done} of ${progress.of} taken`
              }
            >
              {progress === null ? (
                <Button onClick={() => send({ _tag: 'RunAsked', story: null })}>
                  {taken ? 'Take them all again' : 'Take pictures'}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => send({ _tag: 'Stopped' })}
                >
                  Stop
                </Button>
              )}
            </Dock>
          )
        }
        contentClassName="max-w-5xl"
      >
        {model.runProblem === null ? null : (
          <div
            role="alert"
            className="mt-3 flex items-center gap-3 rounded-surface bg-destructive/10 py-2 pr-2 pl-4"
          >
            <p className="min-w-0 flex-1 text-body text-pretty text-destructive">
              {model.runProblem}
            </p>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => send({ _tag: 'UrlAsked' })}
            >
              Change address
            </Button>
          </div>
        )}
        <Contents {...self} />
      </Page>
      {model.asking === null ? null : (
        <AddressDialog
          url={model.asking.url}
          onType={(url) => send({ _tag: 'UrlTyped', url })}
          onChoose={() => send({ _tag: 'UrlChosen' })}
          onClose={() => send({ _tag: 'UrlLeft' })}
        />
      )}
      {output === undefined ? null : (
        <Output
          name={output.name}
          run={output.runs[model.size]}
          busy={model.running !== null}
          onRun={() => send({ _tag: 'RunAsked', story: output.id })}
          onClose={() => send({ _tag: 'OutputChosen', story: null })}
        />
      )}
    </section>
  );
}

function Contents(self: BodyProps): ReactNode {
  const { model, send } = self;
  const { onDisk, stories, problem, waiting } = seenOf(self);
  if (waiting)
    return (
      <div
        role="status"
        aria-label="Looking for pictures"
        className="grid grid-cols-2 gap-4 pt-6 sm:grid-cols-4"
      >
        {[0, 1, 2, 3].map((at) => (
          <Skeleton key={at} className="aspect-[390/844] rounded-surface" />
        ))}
      </div>
    );
  if (problem !== null)
    return (
      <Problem title="The pictures could not be read" problem={problem.message}>
        <Button onClick={() => send({ _tag: 'Retried' })}>Try again</Button>
      </Problem>
    );
  if (stories.length === 0)
    return (
      <div className="grid min-h-[50dvh] place-items-center">
        <Empty>
          <EmptyIcon>
            <ImagesIcon />
          </EmptyIcon>
          <EmptyTitle>
            {model.running === null ? 'No pictures yet' : 'Opening the app…'}
          </EmptyTitle>
          <EmptyDescription>
            {!onDisk
              ? `${model.branch} is not checked out, so its pictures are not on this computer.`
              : model.running === null
                ? 'This is a Kabuki app. Take a picture of every Story, on a phone and on a desktop.'
                : `Asking ${model.running.url} for its Stories.`}
          </EmptyDescription>
        </Empty>
      </div>
    );
  return (
    <Pictures
      model={model}
      stories={stories}
      onOpen={(story) => send({ _tag: 'PictureOpened', story })}
      onOutput={(story) => send({ _tag: 'OutputChosen', story })}
    />
  );
}
