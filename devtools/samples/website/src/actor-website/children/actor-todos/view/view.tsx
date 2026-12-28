import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { hasTodos } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { RemoveDrawer } from './remove-drawer.tsx';
import { Rows } from './rows.tsx';

export function Body(self: ViewPropsOf<typeof TodosShape>) {
  const { root, data, send } = self;
  return (
    <div {...root} className="flex flex-col gap-4 pt-2">
      <div className="flex justify-between gap-2">
        <Button onClick={() => send({ _tag: 'AddOpened' })}>Add todo</Button>
        <Button
          variant="ghost"
          disabled={!hasTodos(data.todos.value)}
          onClick={() => send({ _tag: 'RemoveOpened' })}
        >
          Remove all
        </Button>
      </div>
      <Rows {...self} />
      <AddDialog {...self} />
      <RemoveDrawer {...self} />
    </div>
  );
}
