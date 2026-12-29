import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { AppTitle, reachableComputers } from '@kestack/connect-sdk/ui';
import { GestureProvider } from '@kestack/use-gesture';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import pkg from '../../../../package.json' with { type: 'json' };
import { problemWithThing } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { DeleteDrawer } from './delete-drawer.tsx';
import { Todos } from './todos.tsx';

export function Body(self: ViewPropsOf<typeof TodosShape>) {
  const { root, state, model, data, send } = self;
  const lost = problemWithThing(self);
  return (
    <GestureProvider>
      <div {...root} className="flex h-full">
        <Trail align="center">
          <TrailScreen name="Todos">
            <Page
              notices={[
                lost === null
                  ? null
                  : {
                      id: 'thing',
                      content: (
                        <p
                          role="status"
                          className="pt-3 text-label text-pretty text-muted-foreground"
                        >
                          {lost}.
                        </p>
                      ),
                    },
                model.problem === null
                  ? null
                  : {
                      id: 'problem',
                      content: (
                        <p
                          role="alert"
                          className="pt-3 text-label text-pretty text-destructive"
                        >
                          That was not saved: {model.problem}.
                        </p>
                      ),
                    },
              ]}
              header={
                <Header>
                  <AppTitle
                    about={pkg.connect}
                    open={state._tag === 'TitleOpen'}
                    onOpenChange={(open) =>
                      send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })
                    }
                    computers={data.computers.value}
                    release={data.release.value}
                    onCheck={() => send({ _tag: 'CheckAsked' })}
                    onUpdate={() => send({ _tag: 'UpdateAsked' })}
                    onStop={() => send({ _tag: 'StopAsked' })}
                    onChoose={(computerId) =>
                      send({ _tag: 'ComputerChosen', computerId })
                    }
                  />
                  <HeaderActions className="pr-3">
                    <Button
                      disabled={
                        reachableComputers(data.computers.value).length === 0
                      }
                      onClick={() => send({ _tag: 'AddOpened' })}
                    >
                      <PlusIcon aria-hidden />
                      Add
                    </Button>
                  </HeaderActions>
                </Header>
              }
            >
              <div className="flex flex-col gap-4 pt-2">
                <Todos {...self} />
              </div>
            </Page>
          </TrailScreen>
        </Trail>
        <AddDialog {...self} />
        <DeleteDrawer {...self} />
      </div>
    </GestureProvider>
  );
}
