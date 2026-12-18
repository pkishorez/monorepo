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
import { Tray } from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { DEVTOOLS_BUTTON } from '../logic/shared/index.ts';
import type { DevtoolsShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof DevtoolsShape> & {
  readonly marked: string | null;
  readonly hasWorld: boolean;
  readonly onClear: () => void;
  readonly outline: ReactNode;
  readonly world: ReactNode;
  readonly remote: ReactNode;
};

type Tab = BodyProps['model']['tab'];

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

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

export function Body({
  model,
  marked,
  hasWorld,
  onClear,
  outline,
  world,
  remote,
  send,
}: BodyProps) {
  const tab: Tab = model.tab === 'world' && !hasWorld ? 'outline' : model.tab;
  const tabs = (
    <TabsList className="min-w-0">
      <TabsTab value="outline" className="pointer-coarse:px-3">
        Outline
      </TabsTab>
      {hasWorld && (
        <TabsTab value="world" className="pointer-coarse:px-3">
          Fake world
        </TabsTab>
      )}
      {!model.inline && (
        <TabsTab value="remote" className="pointer-coarse:px-3">
          Remote
        </TabsTab>
      )}
    </TabsList>
  );
  const panels = (
    <TabsPanels>
      <TabsPanel value="outline" className={PANEL}>
        {outline}
      </TabsPanel>
      {hasWorld && (
        <TabsPanel value="world" className={PANEL}>
          {world}
        </TabsPanel>
      )}
      {!model.inline && (
        <TabsPanel value="remote" className={PANEL}>
          {remote}
        </TabsPanel>
      )}
    </TabsPanels>
  );
  const open = () => send({ _tag: 'Sized', size: 'half' });
  return (
    <Tabs
      fill
      value={tab}
      onValueChange={(next) => {
        if (next !== null && next !== tab)
          send({ _tag: 'Switched', tab: next as Tab });
      }}
      className={cn('gap-0', !model.inline && 'contents')}
    >
      {model.inline ? (
        <>
          {hasWorld && (
            <div className="flex h-14 shrink-0 items-center px-4">{tabs}</div>
          )}
          {panels}
        </>
      ) : (
        <>
          <Tray
            label="DevTools"
            size={model.size}
            onSizeChange={(size) => send({ _tag: 'Sized', size })}
            onEscape={() =>
              marked === null ? send({ _tag: 'Sized', size: 'min' }) : onClear()
            }
            head={
              <>
                <div className="min-w-0 flex-1">{tabs}</div>
              </>
            }
            rest={<Opener marked={marked} onOpen={open} onClear={onClear} />}
            restClassName={CLEAR_OF_PAGE}
          >
            {panels}
          </Tray>
        </>
      )}
    </Tabs>
  );
}
