import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { AppTitle, reachableComputers } from '@kestack/connect-sdk/ui';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import pkg from '../../../../package.json' with { type: 'json' };
import type { TodosShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { DeleteDrawer } from './delete-drawer.tsx';
import { Todos } from './todos.tsx';

const ABOUT = { ...pkg.connect, version: pkg.version };

export function Body(self: ViewPropsOf<typeof TodosShape>) {
  const { root, state, model, data, send } = self;
  return (
    <div {...root} className="h-full">
      <Page
        header={
          <Header>
            <AppTitle
              about={ABOUT}
              open={state._tag === 'TitleOpen'}
              onOpenChange={(open) =>
                send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })
              }
              computers={data.computers.value}
              onChoose={(computerId) =>
                send({ _tag: 'ComputerChosen', computerId })
              }
            />
            <HeaderActions className="pr-3">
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
