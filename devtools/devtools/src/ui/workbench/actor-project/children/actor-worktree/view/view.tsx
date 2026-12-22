import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { routes } from '../../../../../routes.js';
import { isUp, summary } from '../../../shared/index.js';
import { appGroups, placeIn } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { AppRows } from './app-rows.js';

export function Body(self: ViewPropsOf<typeof WorktreeShape>) {
  const { root, props, send } = self;
  const { route } = Router.useRouter<typeof routes>();
  const shown =
    route?._tag === 'Workbench'
      ? (route.child?.child?.params.instance ?? null)
      : null;
  const place = placeIn(self);
  const isRunning = place.instances.some(isUp);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail
        name={place.branch}
        over={shown !== null ? <Router.Outlet /> : null}
        onBack={() => send({ _tag: 'InstanceClosed' })}
      >
        <Page
          header={
            <Header>
              <TrailBack label={`Back to ${props.project}`} />
              <HeaderTitle subtitle={summary(place.instances).text}>
                {place.branch}
              </HeaderTitle>
            </Header>
          }
          dock={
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
          }
        >
          <div className="flex flex-col gap-8 pt-3">
            {appGroups(place).map(({ name, cards }) => (
              <section key={name} aria-label={name ?? 'Apps'}>
                {name !== null && (
                  <h2 className="px-2 pb-2 text-caption font-medium text-muted-foreground">
                    {name}
                  </h2>
                )}
                <ul className="-me-2 flex flex-col gap-0.5">
                  {cards.map((card) => (
                    <li key={card.app.name}>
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
        </Page>
      </Trail>
    </div>
  );
}
