import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { AppTitle } from '@kestack/connect-sdk/ui';
import { GestureProvider } from '@kestack/use-gesture';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { NotSaved } from '@kestack/web-platform/ui/blocks/saving';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  createToaster,
  Toaster,
  ToastNotice,
} from '@kestack/web-platform/ui/components/toast';
import pkg from '../../../../package.json' with { type: 'json' };
import {
  openNotSaved,
  placesForNew,
  problemWithThing,
  todoRows,
} from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { Todos } from './todos.tsx';

const toaster = createToaster();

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
                  {todoRows(self).rows.length > 0 && (
                    <HeaderActions className="pr-3">
                      <Button
                        disabled={placesForNew(self).length === 0}
                        onClick={() => send({ _tag: 'AddOpened' })}
                      >
                        <PlusIcon aria-hidden />
                        Add
                      </Button>
                    </HeaderActions>
                  )}
                </Header>
              }
            >
              <div className="flex flex-col gap-4 pt-2">
                <Todos {...self} />
              </div>
            </Page>
          </TrailScreen>
        </Trail>
        <ToastNotice
          toaster={toaster}
          type="error"
          title={
            model.problem === null
              ? null
              : `That was not saved: ${model.problem}.`
          }
          onGone={() => send({ _tag: 'NoticeGone', notice: 'problem' })}
        />
        <ToastNotice
          toaster={toaster}
          about={model.deleted}
          title={
            model.deleted === null
              ? null
              : `“${model.deleted.todo.title}” is deleted.`
          }
          action={{
            label: 'Undo',
            onAction: () => send({ _tag: 'UndoAsked' }),
          }}
          onGone={() => send({ _tag: 'NoticeGone', notice: 'deleted' })}
        />
        <Toaster toaster={toaster} />
        <NotSaved
          change={openNotSaved(self)}
          onClose={() => send({ _tag: 'NotSavedClosed' })}
          onDiscard={() => send({ _tag: 'DiscardAsked' })}
          onRetry={() => send({ _tag: 'TryAgainAsked' })}
        />
        <AddDialog {...self} />
      </div>
    </GestureProvider>
  );
}
