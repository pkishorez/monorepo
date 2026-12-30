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
import type { routes } from '../../../../../routes.js';
import {
  appGroups,
  appsForTests,
  groupState,
  placeIn,
  runningText,
  testsUnreadable,
  worktreeShown,
} from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { AppRows } from './app-rows.js';
import { GroupButton, GroupHeader, GroupMenu } from './group-actions.js';
import { NoApps, Unreadable } from './no-apps.js';
import { RefusedToast } from './shared/index.js';
import { Tests } from './tests.js';

export function Body(self: ViewPropsOf<typeof WorktreeShape>) {
  const { root, model, props, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const shown =
    route?._tag === 'Workbench' ? (route.child?.child ?? null) : null;
  const place = placeIn(self);
  const worktree = worktreeShown(self);
  const unreadableTests = testsUnreadable(self);
  const groups = appGroups(place);
  const everything = {
    name: place.title,
    state: groupState(groups.flatMap(({ cards }) => cards)),
    onStart: () => send({ _tag: 'Started', what: { _tag: 'All' } }),
    onStop: () => send({ _tag: 'Stopped', what: { _tag: 'All' } }),
    onRebuild: () => send({ _tag: 'Rebuilt', what: { _tag: 'All' } }),
  };
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail>
        <TrailScreen name={place.title}>
          <Page
            header={
              <Header>
                <TrailBack label={`Back to ${props.project}`} />
                <HeaderTitle
                  subtitle={
                    worktree._tag === 'Gone' ? undefined : runningText(place)
                  }
                >
                  {place.title}
                </HeaderTitle>
                {worktree._tag === 'Apps' && <GroupMenu {...everything} />}
              </Header>
            }
            dock={
              place.apps.length > 0 &&
              worktree._tag === 'Apps' && (
                <Dock bar>
                  <GroupButton {...everything} isMain />
                </Dock>
              )
            }
          >
            {worktree._tag !== 'Apps' ? (
              <NoApps shown={worktree} />
            ) : (
              <div className="flex flex-col gap-8 pt-3">
                {worktree.unreadable !== null && (
                  <Unreadable
                    what="workbench.ts"
                    message={worktree.unreadable}
                    onCheckAgain={() => send({ _tag: 'CheckedAgain' })}
                  />
                )}
                {worktree.unreadable === null && unreadableTests !== null && (
                  <Unreadable
                    what="tests"
                    message={unreadableTests}
                    onCheckAgain={() => send({ _tag: 'CheckedAgain' })}
                  />
                )}
                <Tests
                  {...self}
                  shownGroup={
                    shown?._tag === 'Tests' ? shown.params.group : null
                  }
                />
                {groups.map(({ name, cards }) => {
                  const listed = [...cards, ...appsForTests(place, name)];
                  return (
                    <section key={name} aria-label={name ?? 'Apps'}>
                      {name !== null && (
                        <GroupHeader name={name} cards={cards} send={send} />
                      )}
                      <ul className="-mx-2">
                        {listed.map((card) => (
                          <li key={card.app.id}>
                            <AppRows
                              place={place}
                              card={card}
                              shown={shown?._tag === 'Tests' ? null : shown}
                              send={send}
                            />
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            )}
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'Returned' })}>
          {shown !== null && <Router.Outlet />}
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
