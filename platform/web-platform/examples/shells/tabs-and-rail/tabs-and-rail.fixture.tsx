import {
  BellIcon,
  CheckSquareIcon,
  NotebookIcon,
  SettingsIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';

type Place = {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
};

const PLACES: ReadonlyArray<Place> = [
  { id: 'todos', label: 'Todos', icon: <CheckSquareIcon aria-hidden /> },
  { id: 'notes', label: 'Notes', icon: <NotebookIcon aria-hidden /> },
  { id: 'alerts', label: 'Alerts', icon: <BellIcon aria-hidden /> },
];

const SETTINGS: Place = {
  id: 'settings',
  label: 'Settings',
  icon: <SettingsIcon aria-hidden />,
};

const RAIL_ITEM =
  'flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground [&_svg]:size-5';

function RailItem({
  place,
  current,
  onSelect,
}: {
  readonly place: Place;
  readonly current: boolean;
  readonly onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      onClick={onSelect}
      className={RAIL_ITEM}
    >
      {place.icon}
      <span className="text-[12px] leading-4 font-medium">{place.label}</span>
    </button>
  );
}

export default function TabsAndRail() {
  const [current, setCurrent] = useState('todos');
  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      <nav
        aria-label="Places"
        className="hidden w-22 shrink-0 flex-col gap-1 border-r-(length:--hairline) border-border px-1 pt-3 pb-3 md:flex"
      >
        {PLACES.map((place) => (
          <RailItem
            key={place.id}
            place={place}
            current={place.id === current}
            onSelect={() => setCurrent(place.id)}
          />
        ))}
        <div className="mt-auto">
          <RailItem
            place={SETTINGS}
            current={current === SETTINGS.id}
            onSelect={() => setCurrent(SETTINGS.id)}
          />
        </div>
      </nav>

      <main className="relative min-h-0 min-w-0 flex-1">
        {[...PLACES, SETTINGS].map((place) => (
          <div
            key={place.id}
            hidden={place.id !== current}
            className="absolute inset-0"
          >
            <Page
              header={
                <Header>
                  <HeaderTitle>{place.label}</HeaderTitle>
                </Header>
              }
            >
              <div className="space-y-3 pt-2">
                {Array.from({ length: 10 }, (_, at) => (
                  <div key={at} className="h-14 rounded-xl bg-foreground/5" />
                ))}
              </div>
            </Page>
          </div>
        ))}
      </main>

      <TabBar aria-label="Places" className="md:hidden">
        <TabBarGroup>
          {PLACES.map((place) => (
            <TabBarItem
              key={place.id}
              aria-label={place.label}
              current={place.id === current}
              onClick={() => setCurrent(place.id)}
            >
              {place.icon}
            </TabBarItem>
          ))}
        </TabBarGroup>
        <TabBarItem
          aria-label={SETTINGS.label}
          current={current === SETTINGS.id}
          onClick={() => setCurrent(SETTINGS.id)}
        >
          {SETTINGS.icon}
        </TabBarItem>
      </TabBar>
    </div>
  );
}
