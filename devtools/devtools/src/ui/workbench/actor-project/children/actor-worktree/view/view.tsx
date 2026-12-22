import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { routes } from '../../../../../routes.js';
import { isUp, summary } from '../../../shared/index.js';
import { appGroups, placeIn, worktreeShown } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { AppRows } from './app-rows.js';
import { NoApps, Unreadable } from './no-apps.js';

export function Body(self: ViewPropsOf<typeof WorktreeShape>) {
  const { root, model, props, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const shown =
    route?._tag === 'Workbench'
      ? (route.child?.child?.params.instance ?? null)
      : null;
  const place = placeIn(self);
  const worktree = worktreeShown(self);
  const isRunning = place.instances.some(isUp);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail
        name={place.title}
        over={shown !== null ? <Router.Outlet /> : null}
        onBack={() => send({ _tag: 'InstanceClosed' })}
      >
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
            </Header>
          }
          dock={
            place.apps.length > 0 &&
            worktree._tag === 'Apps' && (
              <Dock bar>
                {isRunning ? (
                  <Button
                    variant="secondary"
                    onClick={() => send({ _tag: 'AllStopped' })}
                  >
                    Stop all
                  </Button>
                ) : (
                  <Button onClick={() => send({ _tag: 'AllStarted' })}>
                    Start all
                  </Button>
                )}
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
                  message={worktree.unreadable}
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
              {appGroups(place).map(({ name, cards }) => (
                <section key={name} aria-label={name ?? 'Apps'}>
                  {name !== null && (
                    <h2 className="px-2 pb-2 text-caption font-medium text-muted-foreground">
                      {name}
                    </h2>
                  )}
                  <ul className="-me-2 flex flex-col gap-0.5">
                    {cards.map((card) => (
                      <li key={card.app.id}>
                        <AppRows
                          place={place}
                          card={card}
                          shown={shown}
                          send={send}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <p className="px-2 text-caption text-pretty text-muted-foreground">
                To add an app, describe it in this worktree’s workbench.ts.
              </p>
            </div>
          )}
        </Page>
      </Trail>
    </div>
  );
}
