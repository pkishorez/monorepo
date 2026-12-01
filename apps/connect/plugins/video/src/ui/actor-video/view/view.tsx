import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { VideoShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof VideoShape> & {
  readonly list: ReactNode;
  readonly video: ReactNode;
};

export function Body(self: BodyProps) {
  return (
    <>
      {self.video}
      {self.list}
    </>
  );
}
