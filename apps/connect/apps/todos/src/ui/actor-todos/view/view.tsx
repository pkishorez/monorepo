import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ComputersButton, reachableComputers } from '@kestack/connect-sdk/ui';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { TodosShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { DeleteDrawer } from './delete-drawer.tsx';
import { Todos } from './todos.tsx';

export function Body(self: ViewPropsOf<typeof TodosShape>) {
  const { root, model, data, send } = self;
  return (
    <div {...root} className="h-full">
      <Page
        header={
          <Header className="px-2">
            <div className="flex min-w-0 flex-1">
              <ComputersButton
                computers={data.computers.value}
                onChoose={(computerId) =>
                  send({ _tag: 'ComputerChosen', computerId })
                }
              />
            </div>
            <HeaderActions>
              <Button
                disabled={reachableComputers(data.computers.value).length === 0}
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
          <h1 className="text-screen">Todos</h1>
          {model.problem !== null && (
            <p role="alert" className="text-caption text-destructive">
              That was not saved: {model.problem}.
            </p>
          )}
          <Todos {...self} />
        </div>
      </Page>
      <AddDialog {...self} />
      <DeleteDrawer {...self} />
    </div>
  );
}
