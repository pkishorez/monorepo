import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { AccountShape } from '../logic/shared/index.ts';
import { Frame } from '../../../view/shared/index.ts';
import { Computers } from './computers.tsx';
import { Onboarding } from './onboarding.tsx';

export function Body(self: ViewPropsOf<typeof AccountShape>) {
  switch (self._tag) {
    case 'Loading':
      return (
        <Frame logo="busy">
          <p
            role="status"
            className="animate-arrive text-body text-muted-foreground motion-reduce:animate-none"
          >
            Finding your Computers…
          </p>
        </Frame>
      );
    case 'Onboarding':
      return <Onboarding />;
    case 'Connected':
      return <Computers computers={self.state.computers} />;
    case 'Unreachable':
      return (
        <Frame logo="offline">
          <div role="status" className="flex flex-col gap-1">
            <p className="text-body">Connect Cloud isn’t answering</p>
            <p className="text-body text-pretty text-muted-foreground">
              {self.state.reason} Connect tries again by itself.
            </p>
          </div>
        </Frame>
      );
  }
}
