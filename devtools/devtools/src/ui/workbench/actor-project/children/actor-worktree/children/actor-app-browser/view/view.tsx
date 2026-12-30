import { ArrowLeftIcon, MaximizeIcon, RotateCwIcon } from 'lucide-react';
import { useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { BROWSER_SIZE } from '../../../../../../../../server/workbench/rpc/workbench/contract/index.js';
import { routes } from '../../../../../../../routes.js';
import type {
  BrowserAct,
  WorkbenchBrowser,
} from '../../../../../../replica/index.js';
import {
  browserStatus,
  browserTitle,
  pageShown,
} from '../../../shared/index.js';
import {
  DeviceFrame,
  OwnerMark,
  RefusedToast,
  widthWithin,
} from '../../../view/shared/index.js';
import { isSessionConnected, watchedBrowser } from '../shared/index.js';
import type { AppBrowserShape } from '../shape.js';
import { Picture } from './picture.js';

type Self = ViewPropsOf<typeof AppBrowserShape>;

function Controls({
  url,
  isOpen,
  onAct,
}: {
  readonly url: string;
  readonly isOpen: boolean;
  readonly onAct: (act: BrowserAct) => void;
}) {
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Back, in the browser"
        disabled={!isOpen}
        onClick={() => onAct({ _tag: 'WentBack' })}
      >
        <ArrowLeftIcon aria-hidden />
      </Button>
      <p className="min-w-0 flex-1 truncate rounded-full bg-foreground/5 px-3 py-1 text-center text-caption text-muted-foreground">
        {pageShown(url)}
      </p>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Reload the page"
        disabled={!isOpen}
        onClick={() => onAct({ _tag: 'Reloaded' })}
      >
        <RotateCwIcon aria-hidden />
      </Button>
    </>
  );
}

function Watched({
  browser,
  isConnected,
  send,
}: {
  readonly browser: WorkbenchBrowser;
  readonly isConnected: boolean;
  readonly send: Self['send'];
}) {
  const { project, worktree, instance, kind, status, url, picture } = browser;
  const [isFull, setIsFull] = useState(false);
  const { tone, text } = browserStatus(browser);
  const title = browserTitle(browser);
  const isOpen = status === 'Open';
  const act = (done: BrowserAct) => send({ _tag: 'Acted', act: done });
  const frame = (
    <DeviceFrame
      kind={kind}
      bar={<Controls url={url} isOpen={isOpen} onAct={act} />}
    >
      {isOpen ? (
        <Picture
          title={title}
          size={BROWSER_SIZE[kind]}
          picture={picture}
          onAct={act}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-6">
          <p
            role="status"
            className="flex items-center gap-2 text-label font-normal text-pretty"
          >
            <StatusDot tone={tone} />
            {text}
          </p>
        </div>
      )}
    </DeviceFrame>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-2">
        {isConnected && (
          <Button
            variant="secondary"
            size="sm"
            render={
              <Router.Link
                to={routes.Workbench.Worktree.Browser.Kabuki({
                  project,
                  worktree,
                  instance,
                  browser: `${browser.number}`,
                })}
              />
            }
          >
            Inspect
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={() => setIsFull(true)}>
          <MaximizeIcon aria-hidden />
          Full screen
        </Button>
      </div>
      <div
        className="mx-auto w-full"
        style={{
          maxWidth: `min(${BROWSER_SIZE[kind].width}px, ${widthWithin(kind, '(100dvh - 12rem)')})`,
        }}
      >
        {isFull ? <DeviceFrame kind={kind} bar={null} /> : frame}
      </div>
      <Dialog open={isFull} onOpenChange={setIsFull}>
        <DialogContent className="h-dvh max-h-none w-screen max-w-none rounded-none border-0 bg-background px-4 pt-[max(0.5rem,var(--safe-top))] pb-[max(1rem,var(--safe-bottom))] shadow-none">
          <DialogTitle>
            {title} · {instance}
          </DialogTitle>
          <div className="grid min-h-0 flex-1 place-items-center">
            <div
              className="w-full"
              style={{ maxWidth: widthWithin(kind, '(100dvh - 5.5rem)') }}
            >
              {frame}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function Body(self: Self) {
  const { root, props, model, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const opened = route?._tag === 'Workbench' ? route.child?.child : null;
  const isInspecting = opened?._tag === 'Browser' && opened.child !== null;
  const browser = watchedBrowser(self);
  const title =
    browser === null ? `Browser ${props.browser}` : browserTitle(browser);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name={title}>
          <Page
            header={
              <Header>
                <TrailBack label="Back to the worktree" />
                <HeaderTitle subtitle={props.instance}>{title}</HeaderTitle>
                {(browser?.scenario ?? null) !== null && (
                  <OwnerMark owner="Tests" />
                )}
              </Header>
            }
            dock={
              browser !== null && (
                <Dock bar>
                  <div className="flex gap-2 *:flex-1 md:*:flex-none">
                    <Button
                      variant="secondary"
                      disabled={browser.status === 'Closing'}
                      onClick={() => send({ _tag: 'Closed' })}
                    >
                      Stop browser
                    </Button>
                    {browser.status === 'Open' &&
                      browser.inspector !== null && (
                        <Button
                          render={
                            <a
                              href={browser.inspector}
                              target="_blank"
                              rel="noreferrer"
                            />
                          }
                        >
                          Open in Chrome
                        </Button>
                      )}
                  </div>
                </Dock>
              )
            }
          >
            <div className="flex flex-col gap-4 pt-3">
              {browser === null ? (
                <Empty>
                  <EmptyTitle>This browser is closed</EmptyTitle>
                  <EmptyDescription>
                    Go back and open one. It is still signed in.
                  </EmptyDescription>
                </Empty>
              ) : (
                <Watched
                  browser={browser}
                  isConnected={isSessionConnected(self, browser.id)}
                  send={send}
                />
              )}
            </div>
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'Returned' })}>
          {isInspecting && <Router.Outlet />}
        </TrailNext>
      </Trail>
      <RefusedToast
        refused={model.refused}
        onStopTests={() => send({ _tag: 'TestsStopped' })}
        onSeen={() => send({ _tag: 'RefusalSeen' })}
      />
    </div>
  );
}
