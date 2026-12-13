import {
  ChevronRightIcon,
  LayoutGridIcon,
  MonitorIcon,
  SmartphoneIcon,
  UserRoundIcon,
} from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  type Place,
  placesOf,
  placeTitleOf,
  type SettingsShape,
  shownPlaceOf,
} from '../logic/shared/index.ts';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';
import { AccountPanel } from './account-panel.tsx';
import { StackHost, StackPage } from './shared/index.ts';

type Self = ViewPropsOf<typeof SettingsShape> & {
  readonly computerList: ReactNode;
  readonly plugins: ReactNode;
  readonly thisDevice: ReactNode;
};

const WIDE = '(min-width: 48rem)';

const watchWide = (changed: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener('change', changed);
  return () => query?.removeEventListener('change', changed);
};

const useWide = () =>
  useSyncExternalStore(
    watchWide,
    useCallback(() => window.matchMedia?.(WIDE).matches === true, []),
    () => false,
  );

const ICONS: Record<Place, typeof MonitorIcon> = {
  account: UserRoundIcon,
  computers: MonitorIcon,
  apps: LayoutGridIcon,
  device: SmartphoneIcon,
};

const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] @3xl/page:px-8';

const HEADER_COLUMN_CLASS = 'mx-auto w-full max-w-3xl @3xl/page:px-4';

function Scrolled({ children }: { readonly children: ReactNode }) {
  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <div className={COLUMN_CLASS}>{children}</div>
    </div>
  );
}

function PlaceBody({
  self,
  place,
}: {
  readonly self: Self;
  readonly place: Place;
}) {
  switch (place) {
    case 'account':
      return (
        <Scrolled>
          <AccountPanel self={self} />
        </Scrolled>
      );
    case 'computers':
      return self.computerList;
    case 'apps':
      return <Scrolled>{self.plugins}</Scrolled>;
    case 'device':
      return <Scrolled>{self.thisDevice}</Scrolled>;
  }
}

function Places({
  self,
  current,
}: {
  readonly self: Self;
  readonly current: Place | null;
}) {
  return (
    <List className={INSET_LIST_CLASS} aria-label="Settings">
      {placesOf(self).map((row) => {
        const Icon = ICONS[row.place];
        const shown = row.place === current;
        return (
          <ListItem key={row.place} className={INSET_ITEM_CLASS}>
            <button
              type="button"
              aria-current={shown ? 'page' : undefined}
              onClick={() =>
                self.send({ _tag: 'PlaceChosen', place: row.place })
              }
              className={cn(
                rowClass({ lines: row.caption === null ? 1 : 2 }),
                'w-full text-left',
              )}
            >
              <Icon
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground"
              />
              <ListText>
                <ListTitle>{row.title}</ListTitle>
                {row.caption !== null && (
                  <ListCaption>{row.caption}</ListCaption>
                )}
              </ListText>
              {current === null && (
                <ChevronRightIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              )}
            </button>
          </ListItem>
        );
      })}
    </List>
  );
}

function Wide({ self }: { readonly self: Self }) {
  const place = shownPlaceOf(self);
  const [host, setHost] = useState<HTMLElement | null>(null);
  return (
    <div className="flex h-full min-h-0">
      <nav
        aria-label="Settings"
        className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-r border-border/60 px-4 pt-4 pb-6"
      >
        <h1 className="px-1 text-title">Settings</h1>
        <Places self={self} current={place} />
      </nav>
      <section
        ref={setHost}
        aria-label={placeTitleOf(place)}
        className="relative flex min-w-0 flex-1 flex-col"
      >
        <div className={HEADER_COLUMN_CLASS}>
          <Header>
            <HeaderTitle>{placeTitleOf(place)}</HeaderTitle>
          </Header>
        </div>
        <div className="relative min-h-0 flex-1">
          <StackHost value={host}>
            <PlaceBody self={self} place={place} />
          </StackHost>
        </div>
      </section>
    </div>
  );
}

function Narrow({ self }: { readonly self: Self }) {
  const place = self.model.place;
  const [host, setHost] = useState<HTMLElement | null>(null);
  return (
    <div ref={setHost} className="relative h-full overflow-hidden">
      <div className="flex h-full flex-col" inert={place !== null}>
        <Header>
          <HeaderTitle>Settings</HeaderTitle>
        </Header>
        <Scrolled>
          <Places self={self} current={null} />
        </Scrolled>
      </div>
      {place !== null && (
        <StackPage
          key={place}
          title={placeTitleOf(place)}
          back="Settings"
          scroll={false}
          onBack={() => self.send({ _tag: 'PlaceLeft' })}
        >
          <StackHost value={host}>
            <PlaceBody self={self} place={place} />
          </StackHost>
        </StackPage>
      )}
    </div>
  );
}

export function Body(self: Self) {
  return (
    <div className="@container/page h-full min-h-0 bg-background">
      {useWide() ? <Wide self={self} /> : <Narrow self={self} />}
    </div>
  );
}
