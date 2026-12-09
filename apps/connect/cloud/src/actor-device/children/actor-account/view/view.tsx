import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { AccountShape } from '../logic/shared/index.ts';
import { Connected } from './connected.tsx';
import { Menus } from './menus.tsx';
import { Onboarding } from './onboarding.tsx';
import { Screen } from './screen.tsx';

export interface PageView {
  readonly key: string;
  readonly view: ReactNode;
}

export function Body(
  self: ViewPropsOf<typeof AccountShape> & {
    readonly pages: ReadonlyArray<PageView>;
    readonly version: ReactNode;
  },
) {
  switch (self._tag) {
    case 'Loading':
      return (
        <Screen logo="busy" end={<Menus self={self} />}>
          <p
            role="status"
            className="flex animate-arrive items-center justify-center gap-2 text-label text-muted-foreground motion-reduce:animate-none"
          >
            <Spinner aria-hidden />
            Finding your Computers…
          </p>
        </Screen>
      );
    case 'Onboarding':
      return (
        <Onboarding
          email={self.props.active.email}
          menus={<Menus self={self} />}
        />
      );
    case 'Unreachable':
      return (
        <Screen logo="offline" end={<Menus self={self} />}>
          <div role="status" className="flex flex-col gap-2 text-center">
            <h1 className="text-screen text-balance">
              Connect Cloud isn’t answering
            </h1>
            <p className="text-body text-pretty text-muted-foreground">
              {self.state.reason} Connect keeps trying, and shows your Computers
              as soon as it hears back.
            </p>
          </div>
        </Screen>
      );
    case 'Connected':
      return (
        <Connected self={self} pages={self.pages} version={self.version} />
      );
  }
}
