import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { TabsShape } from '../shape.ts';
import { hasUpdates, isLoading, shownApp, yourApps } from '../shared/index.ts';
import { AppIcon } from './shared/index.ts';
import { useDocked } from './use-docked.ts';

const BAR_CLASS =
  'flex shrink-0 items-center border-t-(length:--hairline) border-border bg-background pt-1 pr-[var(--safe-right)] pb-[max(0.5rem,var(--safe-bottom))] pl-[var(--safe-left)] transition-[translate,opacity,visibility] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity md:w-24 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:py-3';

const FLOATING_CLASS = 'absolute inset-x-0 bottom-0 z-sticky md:static';

const AWAY_CLASS =
  'pointer-events-none invisible translate-y-full duration-200 motion-reduce:translate-none motion-reduce:opacity-0 md:pointer-events-auto md:visible md:translate-none md:opacity-100';

export function Body({
  root,
  model,
  data,
  send,
  fullScreen,
  computers,
  openApps,
}: ViewPropsOf<typeof TabsShape> & {
  readonly fullScreen: ReadonlyArray<string | null>;
  readonly computers: ReactNode;
  readonly openApps: ReadonlyArray<{
    readonly app: string;
    readonly page: ReactNode;
  }>;
}) {
  const apps = yourApps({ data });
  const shown = apps.find(({ id }) => id === shownApp(model));
  const isAway = shown !== undefined && fullScreen.includes(shown.id);
  const bar = useRef<HTMLElement>(null);
  const isDocked = useDocked(bar, isAway);
  return (
    <div
      {...root}
      className="relative flex h-full flex-col-reverse overflow-clip md:flex-row"
    >
      <nav
        ref={bar}
        aria-label="Connect"
        className={cn(
          BAR_CLASS,
          !isDocked && FLOATING_CLASS,
          isAway && AWAY_CLASS,
        )}
      >
        <div className="px-1.5">
          <Tab
            name="Computers"
            icon={<MonitorSmartphoneIcon aria-hidden />}
            isCurrent={shown === undefined}
            hasNews={hasUpdates({ data })}
            onPress={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
          />
        </div>
        <div
          aria-hidden
          className="h-8 border-l-(length:--hairline) border-border md:my-1 md:h-0 md:w-12 md:border-t-(length:--hairline) md:border-l-0"
        />
        <div className="flex min-h-0 min-w-0 flex-1 gap-1 overflow-x-auto overscroll-contain px-1.5 [scrollbar-width:none] md:flex-col md:overflow-x-hidden md:overflow-y-auto">
          {apps.length === 0 && !isLoading({ data }) && (
            <span className="flex h-14 items-center px-3 text-caption text-muted-foreground md:px-1 md:text-center">
              Your Apps go here
            </span>
          )}
          {apps.map(({ id, name, icon }) => (
            <Tab
              key={id}
              name={name}
              icon={<AppIcon icon={icon} />}
              isCurrent={id === shown?.id}
              onPress={() =>
                send({
                  _tag: 'Went',
                  to: { _tag: id === shown?.id ? 'App' : 'OpenApp', app: id },
                })
              }
            />
          ))}
        </div>
      </nav>
      <main className="relative min-h-0 min-w-0 flex-1">
        <Panel isShown={shown === undefined}>{computers}</Panel>
        {openApps.map(({ app, page }) => (
          <Panel key={app} isShown={app === shown?.id}>
            {page}
          </Panel>
        ))}
      </main>
    </div>
  );
}

function Tab({
  name,
  icon,
  isCurrent,
  hasNews = false,
  onPress,
}: {
  readonly name: string;
  readonly icon: ReactNode;
  readonly isCurrent: boolean;
  readonly hasNews?: boolean;
  readonly onPress: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (isCurrent)
      button.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isCurrent]);
  return (
    <button
      ref={button}
      type="button"
      title={name}
      aria-description={hasNews ? 'Updates ready' : undefined}
      aria-current={isCurrent ? 'page' : undefined}
      onClick={onPress}
      className="flex h-14 w-20 shrink-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-control px-1 text-muted-foreground outline-none select-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground [&_svg]:size-5.5"
    >
      <span className="relative">
        {icon}
        {hasNews && (
          <StatusDot tone="ready" className="absolute -top-0.5 -right-1" />
        )}
      </span>
      <span className="max-w-full truncate text-[11px] leading-3.5 font-medium">
        {name}
      </span>
    </button>
  );
}

function Panel({
  isShown,
  children,
}: {
  readonly isShown: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      hidden={!isShown}
      className="absolute inset-0 flex flex-col [&[hidden]]:hidden"
    >
      {children}
    </div>
  );
}
