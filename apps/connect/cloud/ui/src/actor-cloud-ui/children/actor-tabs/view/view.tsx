import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { TabsShape } from '../shape.ts';
import { isLoading, shownApp, yourApps } from '../shared/index.ts';
import { AppIcon } from './shared/index.ts';

export function Body({
  root,
  model,
  data,
  send,
  computers,
  openApps,
}: ViewPropsOf<typeof TabsShape> & {
  readonly computers: ReactNode;
  readonly openApps: ReadonlyArray<{
    readonly app: string;
    readonly page: ReactNode;
  }>;
}) {
  const apps = yourApps({ data });
  const shown = apps.find(({ id }) => id === shownApp(model));
  return (
    <div {...root} className="flex h-full flex-col-reverse md:flex-row">
      <nav
        aria-label="Connect"
        className="flex shrink-0 items-center border-t-(length:--hairline) border-border pt-1 pr-[env(safe-area-inset-right)] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:w-24 md:flex-col md:border-t-0 md:border-r-(length:--hairline) md:py-3"
      >
        <div className="px-1.5">
          <Tab
            name="Computers"
            icon={<MonitorSmartphoneIcon aria-hidden />}
            isCurrent={shown === undefined}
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
                send(
                  id === shown?.id
                    ? { _tag: 'ChoiceAsked' }
                    : { _tag: 'Went', to: { _tag: 'OpenApp', app: id } },
                )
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
  onPress,
}: {
  readonly name: string;
  readonly icon: ReactNode;
  readonly isCurrent: boolean;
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
      aria-current={isCurrent ? 'page' : undefined}
      onClick={onPress}
      className="flex h-14 w-20 shrink-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-control px-1 text-muted-foreground outline-none select-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground [&_svg]:size-5.5"
    >
      {icon}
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
