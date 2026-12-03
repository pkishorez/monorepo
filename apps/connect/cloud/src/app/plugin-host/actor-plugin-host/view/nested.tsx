import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Nested, NestedNote } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  computerNameOf,
  isLocal,
  type PluginHostShape,
  screenOf,
  titleOf,
  trustedOf,
} from '../logic/shared/index.ts';
import { DrawnNested } from './drawn.tsx';

export function NestedBody(self: ViewPropsOf<typeof PluginHostShape>) {
  const screen = screenOf(self);
  const computer = computerNameOf(self);
  const waiting = (
    <Nested title={titleOf(self)}>
      {isLocal(self) && computer !== null && (
        <NestedNote>
          On {computer}
          {trustedOf(self) ? ', trusted' : ''}.
        </NestedNote>
      )}
    </Nested>
  );
  return screen._tag === 'Drawn' ? (
    <DrawnNested mounted={screen.mounted} waiting={waiting} />
  ) : (
    waiting
  );
}
