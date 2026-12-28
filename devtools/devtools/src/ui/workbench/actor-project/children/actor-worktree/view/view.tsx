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
import { summary } from '../../../shared/index.js';
import {
  appGroups,
  groupState,
  placeIn,
  testsUnreadable,
  worktreeShown,
} from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { AppRows } from './app-rows.js';
import { GroupButton, GroupHeader, GroupMenu } from './group-actions.js';
import { TestsRow } from './tests-row.js';
import { NoApps, Unreadable } from './no-apps.js';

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
                    worktree._tag === 'Gone'
                      ? undefined
                      : summary(place.instances).text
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
                {model.refused !== null && (
                  <p
                    role="alert"
                    className="px-2 text-label font-normal text-destructive"
                  >
                    {model.refused}
                  </p>
                )}
                {groups.map(({ name, cards }) => (
                  <section key={name} aria-label={name ?? 'Apps'}>
                    {name !== null && (
                      <GroupHeader name={name} cards={cards} send={send} />
                    )}
                    <ul className="-me-2 flex flex-col gap-0.5">
                      {cards.map((card) => (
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
                    <TestsRow
                      {...self}
                      group={name}
                      isShown={
                        shown?._tag === 'Tests' && shown.params.group === name
                      }
                    />
                  </section>
                ))}
                <p className="px-2 text-caption text-pretty text-muted-foreground">
                  To add an app, describe it in this worktree’s workbench.ts.
                </p>
              </div>
            )}
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'Returned' })}>
          {shown !== null && <Router.Outlet />}
        </TrailNext>
      </Trail>
    </div>
  );
}
