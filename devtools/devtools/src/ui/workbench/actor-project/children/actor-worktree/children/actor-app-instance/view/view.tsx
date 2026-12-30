import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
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
import type { routes } from '../../../../../../../routes.js';
import { isUp } from '../../../../../../replica/index.js';
import { ownerShown } from '../../../shared/index.js';
import {
  InstanceMenu,
  OwnerMark,
  RefusedToast,
} from '../../../view/shared/index.js';
import { sessionsWithin, shownInstance } from '../shared/index.js';
import type { Shown } from '../shared/index.js';
import type { AppInstanceShape } from '../shape.js';
import { Log } from './log.js';
import { Sessions } from './sessions.js';
import { SecretsDialog, TakeOverDrawer } from './questions.js';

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
  shown: { tone, text, address, app, instance, missing },
  send,
}: {
  readonly shown: Shown;
  readonly send: Self['send'];
}) {
  return (
    <dl className="flex flex-col">
      <Fact
        name="Status"
        end={isUp(instance) && <OwnerMark owner={ownerShown(instance)} />}
      >
        <span role="status" className="flex items-center gap-2">
          <StatusDot tone={tone} />
          {text}
        </span>
      </Fact>
      {instance.problem !== null && (
        <p role="alert" className="pb-2 ps-23 text-label text-pretty">
          {instance.problem}
        </p>
      )}
      {missing !== null && (
        <p className="pb-2 ps-23 text-label font-normal text-pretty text-muted-foreground">
          {missing}
        </p>
      )}
      {app.ways.length > 1 && (
        <Fact name="Runs with">
          <SegmentedControl
            size="sm"
            aria-label="Runs with"
            value={instance.way}
            onValueChange={(way) => {
              if (way !== null) send({ _tag: 'WaySwitched', way });
            }}
          >
            {app.ways.map(({ name }) => (
              <SegmentedControlItem key={name} value={name}>
                {name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </Fact>
      )}
      {address !== null && (
        <Fact
          name="Address"
          end={<CopyButton text={address} label="Copy the address" />}
        >
          {instance.status === 'Running' ? (
            <a
              href={address}
              target="_blank"
              rel="noreferrer"
              className="rounded-inset underline underline-offset-2 outline-none focus-visible:outline-2 focus-visible:outline-ring"
            >
              {address.replace('https://', '')}
            </a>
          ) : (
            address.replace('https://', '')
          )}
        </Fact>
      )}
    </dl>
  );
}

function Actions({
  shown: { instance, address, isWebApp },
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
        {instance.status === 'Running' &&
          address !== null &&
          (isWebApp ? (
            <>
              <Button
                variant="secondary"
                onClick={() => send({ _tag: 'BrowserAsked', kind: 'Safari' })}
              >
                Open Safari
              </Button>
              <Button
                onClick={() => send({ _tag: 'BrowserAsked', kind: 'Chrome' })}
              >
                Open a browser
              </Button>
            </>
          ) : (
            <Button
              render={<a href={address} target="_blank" rel="noreferrer" />}
            >
              Open
            </Button>
          ))}
      </div>
    </Dock>
  );
}

function Inspecting({
  title,
  app,
}: {
  readonly title: string;
  readonly app: string;
}) {
  return (
    <Trail>
      <TrailScreen name={title}>
        <Page
          scroll={false}
          header={
            <Header>
              <TrailBack label={`Back to ${app}`} />
              <HeaderTitle subtitle="Kabuki Session">{title}</HeaderTitle>
            </Header>
          }
        >
          <Router.Outlet />
        </Page>
      </TrailScreen>
    </Trail>
  );
}

export function Body(self: Self) {
  const { root, props, model, data, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const opened = route?._tag === 'Workbench' ? route.child?.child : null;
  const inspected =
    opened?._tag === 'Instance' ? (opened.child?.params.session ?? null) : null;
  const shown = shownInstance(self);
  if (shown === null)
    return (
      <div {...root} className="flex min-h-0 flex-1 flex-col">
        <Trail>
          <TrailScreen name={props.instance}>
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
          </TrailScreen>
        </Trail>
      </div>
    );

  const { title, worktree, app, instance, hasBuild } = shown;
  const sessions = sessionsWithin(self, instance);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name={title}>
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
                  onRebuild={hasBuild ? () => send({ _tag: 'Rebuilt' }) : null}
                  onStop={() => send({ _tag: 'Stopped' })}
                  onDelete={() => send({ _tag: 'Deleted' })}
                />
              </Header>
            }
            dock={<Actions shown={shown} send={send} />}
          >
            <div className="flex flex-col gap-8 pt-3">
              <div className="flex flex-col gap-3">
                {app.about !== null && (
                  <p className="max-w-[65ch] text-body text-pretty text-muted-foreground">
                    {app.about}
                  </p>
                )}
                <Facts shown={shown} send={send} />
              </div>
              <Sessions
                sessions={sessions}
                instance={props}
                shown={inspected}
              />
              <Log
                key={instance.name}
                text={
                  data.log.value._tag === 'Pending'
                    ? ''
                    : (data.log.value.value?.text ?? '')
                }
              />
            </div>
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'Returned' })}>
          {inspected !== null && (
            <Inspecting
              title={
                sessions.find(({ name }) => name === inspected)?.title ??
                inspected
              }
              app={title}
            />
          )}
        </TrailNext>
      </Trail>
      <RefusedToast
        refused={model.refused}
        onStopTests={() => send({ _tag: 'TestsStopped' })}
        onSeen={() => send({ _tag: 'RefusalSeen' })}
      />
      <SecretsDialog {...self} />
      <TakeOverDrawer {...self} />
    </div>
  );
}
