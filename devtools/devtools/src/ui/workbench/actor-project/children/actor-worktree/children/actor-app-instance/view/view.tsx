import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { toast } from '@kestack/web-platform/ui/components/toast';
import { isUp } from '../../../../../shared/index.js';
import { InstanceMenu } from '../../../view/shared/index.js';
import { shownInstance } from '../shared/index.js';
import type { Shown } from '../shared/index.js';
import type { AppInstanceShape } from '../shape.js';

type Self = ViewPropsOf<typeof AppInstanceShape>;

function Fact({
  name,
  end,
  children,
}: {
  readonly name: string;
  readonly end?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-row items-center gap-3">
      <dt className="w-20 shrink-0 text-label font-normal text-muted-foreground">
        {name}
      </dt>
      <dd className="min-w-0 flex-1 truncate text-label font-normal">
        {children}
      </dd>
      {end}
    </div>
  );
}

function Facts({
  shown: { tone, text, address, app, instance },
  send,
}: {
  readonly shown: Shown;
  readonly send: Self['send'];
}) {
  return (
    <dl className="flex flex-col">
      <Fact name="Status">
        <span role="status" className="flex items-center gap-2">
          <StatusDot tone={tone} />
          {text}
        </span>
      </Fact>
      {instance.way !== null && (
        <Fact name="Runs with">
          <SegmentedControl
            size="sm"
            aria-label="Runs with"
            value={instance.way}
            onValueChange={(way) => {
              if (way !== null) send({ _tag: 'WaySwitched', way });
            }}
          >
            {app.ways.map((way) => (
              <SegmentedControlItem key={way} value={way}>
                {way}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </Fact>
      )}
      {address !== null && (
        <Fact
          name="Address"
          end={
            <CopyButton text={`https://${address}`} label="Copy the address" />
          }
        >
          {address}
        </Fact>
      )}
    </dl>
  );
}

function Output({ output }: { readonly output: string }) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2 className="text-caption font-medium text-muted-foreground">Output</h2>
      {output === '' ? (
        <p className="text-label font-normal text-muted-foreground">
          Start it to see its output here.
        </p>
      ) : (
        <Code>{output}</Code>
      )}
    </section>
  );
}

function Actions({
  shown: { instance, address },
  send,
}: {
  readonly shown: Shown;
  readonly send: Self['send'];
}) {
  return (
    <Dock bar>
      <div className="flex gap-2 *:flex-1 md:*:flex-none">
        {isUp(instance) ? (
          <Button variant="secondary" onClick={() => send({ _tag: 'Stopped' })}>
            Stop
          </Button>
        ) : (
          <Button onClick={() => send({ _tag: 'Started' })}>
            {instance.status === 'Failed' ? 'Try again' : 'Start'}
          </Button>
        )}
        {instance.status === 'Running' && address !== null && (
          <Button
            onClick={() => {
              toast(`Opens ${address}`);
            }}
          >
            Open
          </Button>
        )}
      </div>
    </Dock>
  );
}

export function Body(self: Self) {
  const { root, props, send } = self;
  const shown = shownInstance(self);
  if (shown === null)
    return (
      <div {...root} className="flex min-h-0 flex-1 flex-col">
        <Trail name={props.instance}>
          <Page
            header={
              <Header>
                <TrailBack label="Back to the worktree" />
                <HeaderTitle>{props.instance}</HeaderTitle>
              </Header>
            }
          >
            <Empty>
              <EmptyTitle>Not in this worktree</EmptyTitle>
              <EmptyDescription>
                Go back and start it to see it here.
              </EmptyDescription>
            </Empty>
          </Page>
        </Trail>
      </div>
    );

  const { title, worktree, app, instance } = shown;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail name={title}>
        <Page
          header={
            <Header>
              <TrailBack label={`Back to ${worktree}`} />
              <HeaderTitle subtitle={worktree}>{title}</HeaderTitle>
              <InstanceMenu
                name={title}
                data={app.data}
                isUp={isUp(instance)}
                onStart={() => send({ _tag: 'Started' })}
                onStop={() => send({ _tag: 'Stopped' })}
                onDelete={() => send({ _tag: 'Deleted' })}
              />
            </Header>
          }
          dock={<Actions shown={shown} send={send} />}
        >
          <div className="flex flex-col gap-8 pt-3">
            <Facts shown={shown} send={send} />
            <Output output={instance.output} />
          </div>
        </Page>
      </Trail>
    </div>
  );
}
