import type { ReactNode } from 'react';
import { SlidersHorizontalIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { Tray } from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { DEVTOOLS_BUTTON } from '../shape.ts';
import type { DevtoolsShape, Tab } from '../shape.ts';
import { shownOf, tabsOf } from '../shared/index.ts';

type BodyProps = ViewPropsOf<typeof DevtoolsShape> & {
  readonly marked: string | null;
  readonly hasScenes: boolean;
  readonly hasFakes: boolean;
  readonly heard: ReadonlyArray<boolean>;
  readonly onClear: () => void;
  readonly scenes: ReactNode;
  readonly world: ReactNode;
  readonly inside: ReactNode;
  readonly remote: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

const NAMES: Readonly<Record<Tab, string>> = {
  scenes: 'Scenes',
  world: 'World',
  inside: 'Inside',
  remote: 'Remote',
};

const CLEAR_OF_PAGE = cn(
  'max-md:[body:has([data-slot=page-dock])_&]:bottom-[calc(4.75rem+var(--safe-bottom,env(safe-area-inset-bottom)))]',
  '[body:has([data-slot=launcher-button])_&]:right-auto [body:has([data-slot=launcher-button])_&]:left-3',
  'max-md:[body:has([data-slot=launcher-button][data-open])_&]:hidden',
);

function Opener({
  marked,
  onOpen,
  onClear,
}: {
  readonly marked: string | null;
  readonly onOpen: () => void;
  readonly onClear: () => void;
}) {
  return (
    <div
      {...{ [DEVTOOLS_BUTTON]: '' }}
      className="flex max-w-[calc(100vw-1.5rem)] items-center rounded-full border border-border bg-popover shadow-lg"
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open DevTools"
        title="Open DevTools (Ctrl /)"
        className={cn(
          'flex h-11 min-w-11 touch-manipulation items-center justify-center rounded-full text-label transition-[color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring motion-safe:active:scale-97',
          marked === null
            ? 'text-muted-foreground pointer-fine:hover:text-foreground'
            : 'min-w-0 pl-4',
        )}
      >
        {marked === null ? (
          <SlidersHorizontalIcon aria-hidden className="size-4" />
        ) : (
          <span className="truncate">{marked}</span>
        )}
      </button>
      {marked !== null && (
        <button
          type="button"
          onClick={onClear}
          aria-label={`Clear the box around ${marked}`}
          className="grid size-11 shrink-0 touch-manipulation place-items-center rounded-full text-located transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring motion-safe:active:scale-97"
        >
          <XIcon aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}

function Connecting() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center">
      <Spinner label="Connecting to the app" />
    </div>
  );
}

export function Body({
  model,
  marked,
  hasScenes,
  hasFakes,
  heard,
  onClear,
  scenes,
  world,
  inside,
  remote,
  send,
}: BodyProps) {
  const tabs = tabsOf({
    scenes: hasScenes,
    fakes: hasFakes,
    inline: model.inline,
    heard,
  });
  const tab = shownOf(model.tab, tabs);
  const content: Readonly<Record<Tab, ReactNode>> = {
    scenes,
    world,
    inside,
    remote,
  };
  const list = tabs.length > 1 && (
    <TabsList variant="highlight" className="min-w-0">
      {tabs.map((one) => (
        <TabsTab key={one} value={one}>
          {NAMES[one]}
        </TabsTab>
      ))}
    </TabsList>
  );
  const panels =
    tab === null ? (
      <Connecting />
    ) : (
      <TabsPanels>
        {tabs.map((one) => (
          <TabsPanel key={one} value={one} className={PANEL}>
            {content[one]}
          </TabsPanel>
        ))}
      </TabsPanels>
    );
  const open = () => send({ _tag: 'Sized', size: 'half' });
  return (
    <Tabs
      fill
      value={tab ?? 'inside'}
      onValueChange={(next) => {
        if (next !== null && next !== tab)
          send({ _tag: 'Switched', tab: next as Tab });
      }}
      className={cn(model.inline ? 'h-full gap-0' : 'contents')}
    >
      {model.inline ? (
        <>
          {list !== false && (
            <div className="flex h-12 shrink-0 items-center px-3">{list}</div>
          )}
          {panels}
        </>
      ) : (
        <Tray
          label="DevTools"
          size={model.size}
          onSizeChange={(size) => send({ _tag: 'Sized', size })}
          onEscape={() =>
            marked === null ? send({ _tag: 'Sized', size: 'min' }) : onClear()
          }
          head={<div className="min-w-0 flex-1">{list}</div>}
          rest={<Opener marked={marked} onOpen={open} onClear={onClear} />}
          restClassName={CLEAR_OF_PAGE}
        >
          {panels}
        </Tray>
      )}
    </Tabs>
  );
}
