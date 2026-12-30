import { ArrowLeftIcon, RotateCwIcon } from 'lucide-react';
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
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { BROWSER_SIZE } from '../../../../../../../../server/workbench/rpc/workbench/contract/index.js';
import { routes } from '../../../../../../../routes.js';
import type { WorkbenchBrowser } from '../../../../../../replica/index.js';
import {
  browserStatus,
  browserTitle,
  pageShown,
} from '../../../shared/index.js';
import { isSessionConnected, watchedBrowser } from '../shared/index.js';
import type { AppBrowserShape } from '../shape.js';
import { Picture } from './picture.js';

type Self = ViewPropsOf<typeof AppBrowserShape>;

function Watched({
  browser,
  isConnected,
  send,
}: {
  readonly browser: WorkbenchBrowser;
  readonly isConnected: boolean;
  readonly send: Self['send'];
}) {
  const { project, worktree, instance, status, url, picture } = browser;
  const { tone, text } = browserStatus(browser);
  const title = browserTitle(browser);
  const isOpen = status === 'Open';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-row items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Back, in the browser"
          disabled={!isOpen}
          onClick={() => send({ _tag: 'Acted', act: { _tag: 'WentBack' } })}
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Reload the page"
          disabled={!isOpen}
          onClick={() => send({ _tag: 'Acted', act: { _tag: 'Reloaded' } })}
        >
          <RotateCwIcon aria-hidden />
        </Button>
        <p className="min-w-0 flex-1 truncate ps-1 text-label font-normal text-muted-foreground">
          {pageShown(url)}
        </p>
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
      </div>
      {isOpen ? (
        <Picture
          title={title}
          size={BROWSER_SIZE[browser.kind]}
          picture={picture}
          onAct={(act) => send({ _tag: 'Acted', act })}
        />
      ) : (
        <div className="grid aspect-[8/5] w-full place-items-center rounded-surface bg-muted p-6">
          <p
            role="status"
            className="flex items-center gap-2 text-label font-normal text-pretty"
          >
            <StatusDot tone={tone} />
            {text}
          </p>
        </div>
      )}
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
              {model.refused !== null && (
                <p role="alert" className="text-label text-destructive">
                  {model.refused}
                </p>
              )}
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
    </div>
  );
}
