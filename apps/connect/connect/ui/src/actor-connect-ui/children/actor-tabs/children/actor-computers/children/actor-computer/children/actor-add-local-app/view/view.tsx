import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ChooseFolder } from './choose-folder.tsx';
import { NameApp } from './name-app.tsx';
import type { AddLocalAppShape } from '../shape.ts';

export function Body(self: ViewPropsOf<typeof AddLocalAppShape>) {
  const { root, state, props, send } = self;
  return (
    <div {...root} className="flex min-h-0 flex-col gap-2">
      {state._tag === 'Choosing' ? (
        <ChooseFolder {...self} />
      ) : (
        <NameApp
          computer={props.computer}
          found={state.found}
          name={state.name}
          onName={(name) => send({ _tag: 'NameTyped', name })}
          onBack={() => send({ _tag: 'BackAsked' })}
          onAdd={() => send({ _tag: 'AddAsked' })}
        />
      )}
    </div>
  );
}
