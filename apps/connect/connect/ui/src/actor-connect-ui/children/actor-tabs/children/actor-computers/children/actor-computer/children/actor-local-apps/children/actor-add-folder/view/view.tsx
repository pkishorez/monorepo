import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DialogActions,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { AppToAdd } from '../../../../../../../../../view/shared/index.ts';
import { ChooseFolder } from './choose-folder.tsx';
import type { AddFolderShape } from '../shape.ts';

export function Body(self: ViewPropsOf<typeof AddFolderShape>) {
  const { root, state, props, send } = self;
  return (
    <div {...root} className="flex min-h-0 flex-col gap-2">
      {state._tag === 'Choosing' ? (
        <ChooseFolder {...self} />
      ) : (
        <div className="flex flex-col gap-4">
          <DialogTitle>Add this App?</DialogTitle>
          <AppToAdd
            app={state.found.app}
            folder={state.found.folder}
            isNew={false}
            computer={props.computer}
          />
          <DialogActions>
            <Button variant="quiet" onClick={() => send({ _tag: 'BackAsked' })}>
              Back
            </Button>
            <Button onClick={() => send({ _tag: 'AddAsked' })}>Add</Button>
          </DialogActions>
        </div>
      )}
    </div>
  );
}
