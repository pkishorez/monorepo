import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { type AccountShape, listingOf } from '../logic/shared/index.ts';
import { Listed, type TabView } from './listed.tsx';
import { Menus } from './menus.tsx';
import { Screen } from './screen.tsx';

export function Body(
  self: ViewPropsOf<typeof AccountShape> & {
    readonly computers: ReactNode;
    readonly tabs: ReadonlyArray<TabView>;
    readonly settings: ReactNode;
  },
) {
  const listing = listingOf(self);
  switch (listing._tag) {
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
    case 'Unreachable':
      return (
        <Screen logo="offline" end={<Menus self={self} />}>
          <div role="status" className="flex flex-col gap-2 text-center">
            <h1 className="text-screen text-balance">Cloud isn’t answering</h1>
            <p className="text-body text-pretty text-muted-foreground">
              {listing.reason} Connect keeps trying, and shows your Computers as
              soon as it hears back.
            </p>
          </div>
        </Screen>
      );
    case 'Listed':
      return (
        <Listed
          self={self}
          listing={listing}
          computers={self.computers}
          tabs={self.tabs}
          settings={self.settings}
        />
      );
  }
}
