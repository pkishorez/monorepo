import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Stack,
  useStack,
  useStackSwipe,
} from '@kestack/web-platform/ui/blocks/stack';
import { screenKeyOf, type VideoShape } from '../logic/shared/index.ts';
import { PickVideo } from './pick.tsx';
import { OuterStackProvider } from './shared/index.ts';

type BodyProps = ViewPropsOf<typeof VideoShape> & {
  readonly list: ReactNode;
  readonly screen: ReactNode;
};

export function Body(self: BodyProps) {
  const outer = useStack();
  const watching = self._tag === 'Watching';
  useStackSwipe(!watching);
  return (
    <OuterStackProvider value={outer}>
      <Stack
        screen={screenKeyOf(self)}
        move={self.model.move}
        below={watching ? self.list : undefined}
        onBack={() => self.send({ _tag: 'BackAsked' })}
        empty={<PickVideo />}
      >
        {watching ? self.screen : self.list}
      </Stack>
    </OuterStackProvider>
  );
}
