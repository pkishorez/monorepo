import { EllipsisIcon, PlayIcon, UnplugIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Stack, StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Menu,
  MenuContent,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { routes } from '../../../../routes.js';
import {
  AppMenuItems,
  BuildFailure,
  BuildRow,
  folderName,
} from '../../../view/shared/index.js';
import { appOf, isStale, statusOf } from '../logic/shared/index.js';
import type { FakeAppShape } from '../logic/shared/index.js';
import { OpenTabs } from './open-tabs.js';
import { Screens } from './screens.js';

type Self = ViewPropsOf<typeof FakeAppShape>;

export function Body(self: Self) {
  const { root, props, state, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const opened = route?._tag === 'FakeApp' ? route.child : undefined;
  const app = appOf(self);
  const name = app?.name ?? props.id;
  const isLeaving = state._tag === 'Stopping';

  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Stack
        wide="panel"
        onBack={() => send({ _tag: 'WentBack' })}
        over={
          opened && (
            <Page
              scroll={false}
              header={
                <Header>
                  <StackBack label={`Back to ${name}`} />
                  <HeaderTitle>{opened.params.name}</HeaderTitle>
                </Header>
              }
            >
              <Router.Outlet />
            </Page>
          )
        }
      >
        <Page
          contentClassName="max-w-6xl"
          header={
            <Header>
              <StackBack label="Back to Fake Apps" />
              <HeaderTitle
                subtitle={
                  isLeaving
                    ? 'Stopping…'
                    : app && (
                        <>
                          Built <Freshness at={app.builtAt} />
                        </>
                      )
                }
              >
                {name}
              </HeaderTitle>
              {app && !isLeaving && (
                <HeaderActions>
                  <Menu>
                    <MenuTrigger
                      aria-label={`More for ${app.name}`}
                      render={<Button size="icon" variant="ghost" />}
                    >
                      <EllipsisIcon aria-hidden />
                    </MenuTrigger>
                    <MenuContent align="end">
                      <AppMenuItems
                        app={app}
                        onRebuild={
                          state._tag === 'Rebuilding'
                            ? undefined
                            : () => send({ _tag: 'RebuildAsked' })
                        }
                        onStop={() => send({ _tag: 'StopAsked' })}
                      />
                    </MenuContent>
                  </Menu>
                </HeaderActions>
              )}
            </Header>
          }
        >
          <Content {...self} />
        </Page>
      </Stack>
    </div>
  );
}

function Absent(self: Self) {
  const status = statusOf(self);
  if (status === 'unreachable')
    return (
      <Empty>
        <EmptyIcon>
          <UnplugIcon />
        </EmptyIcon>
        <EmptyTitle>Can’t reach DevTools</EmptyTitle>
        <EmptyDescription>
          DevTools isn’t running. Start it again with: devtools
        </EmptyDescription>
      </Empty>
    );
  if (status === 'gone')
    return (
      <Empty>
        <EmptyIcon>
          <PlayIcon />
        </EmptyIcon>
        <EmptyTitle>This app isn’t running</EmptyTitle>
        <EmptyDescription>Start it again from Fake Apps.</EmptyDescription>
      </Empty>
    );
  return null;
}

function Content(self: Self) {
  const { model, state, send } = self;
  if (state._tag === 'Stopping') return null;
  if (statusOf(self) !== 'running') return <Absent {...self} />;
  return (
    <div className="flex flex-col gap-4 pt-2">
      {isStale(self) && (
        <StaleBanner variant="failed">
          Can’t reach DevTools. This is what it said last.
        </StaleBanner>
      )}
      {model.unstopped !== null && (
        <StaleBanner
          variant="failed"
          action={{
            label: 'Try again',
            onClick: () => send({ _tag: 'StopAsked' }),
          }}
        >
          Couldn’t stop it. {model.unstopped}
        </StaleBanner>
      )}
      {state._tag === 'Rebuilding' && (
        <List aria-label="Build">
          <BuildRow
            folder={state.folder}
            line={state.line}
            onCancel={() => send({ _tag: 'RebuildCancelled' })}
          />
        </List>
      )}
      {state._tag === 'Failed' && (
        <BuildFailure
          title={`Couldn’t rebuild ${folderName(state.folder)}`}
          message={state.message}
          onRetry={() => send({ _tag: 'RebuildAsked' })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      )}
      <div>
        <OpenTabs {...self} />
        <Screens {...self} />
      </div>
    </div>
  );
}
