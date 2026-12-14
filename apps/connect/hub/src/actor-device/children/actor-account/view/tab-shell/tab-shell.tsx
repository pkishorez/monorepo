import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  BADGE_CLASS,
  BAR_MOTION_CLASS,
  END_CLASS,
  FRAME_CLASS,
  LABEL_CLASS,
  NAV_CLASS,
  PANEL_CLASS,
  PANELS_CLASS,
  PILL_CLASS,
  ROOM_CLASS,
  START_CLASS,
  TAB_CLASS,
  WIDE,
} from './styles.ts';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';

export type TabShellTab = {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly icon: ReactNode;
  readonly badge?: ReactNode;
  readonly end?: boolean;
};

export type TabShellProps = {
  readonly 'aria-label': string;
  readonly tabs: ReadonlyArray<TabShellTab>;
  readonly current: string;
  readonly filled?: boolean;
  readonly onSelect: (id: string) => void;
  readonly className?: string;
  readonly children: ReactNode;
};

const Current = createContext<string | null>(null);

const subscribeWidth = (onChange: () => void) => {
  if (typeof matchMedia !== 'function') return () => {};
  const list = matchMedia(WIDE);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

const wideNow = () =>
  typeof matchMedia === 'function' && matchMedia(WIDE).matches;

function useHeight<T extends HTMLElement>(on: boolean) {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!on || element === null) return setHeight(0);
    const measure = () => setHeight(element.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    return () => sizes.disconnect();
  }, [on]);
  return { ref, height };
}

function useTabShell(): { readonly wide: boolean } {
  return {
    wide: useSyncExternalStore(subscribeWidth, wideNow, () => false),
  };
}

function Tab({
  tab,
  current,
  onSelect,
}: {
  readonly tab: TabShellTab;
  readonly current: boolean;
  readonly onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      aria-current={current ? 'page' : undefined}
      aria-label={tab.description ?? tab.label}
      title={tab.description ?? tab.label}
      onClick={() => onSelect(tab.id)}
      className={TAB_CLASS}
    >
      <span className={PILL_CLASS}>
        {tab.icon}
        {tab.badge !== undefined && tab.badge !== null && (
          <span className={BADGE_CLASS}>{tab.badge}</span>
        )}
      </span>
      <span aria-hidden className={LABEL_CLASS}>
        {tab.label}
      </span>
    </button>
  );
}

function BarTab({
  tab,
  current,
  onSelect,
}: {
  readonly tab: TabShellTab;
  readonly current: boolean;
  readonly onSelect: (id: string) => void;
}) {
  return (
    <TabBarItem
      aria-label={tab.description ?? tab.label}
      current={current}
      badge={tab.badge}
      onClick={() => onSelect(tab.id)}
    >
      {tab.icon}
    </TabBarItem>
  );
}

export function TabShell({
  tabs,
  current,
  filled = false,
  onSelect,
  className,
  children,
  ...props
}: TabShellProps) {
  const start = tabs.filter((tab) => tab.end !== true);
  const end = tabs.filter((tab) => tab.end === true);
  const { wide } = useTabShell();
  const bar = useHeight<HTMLElement>(!wide);
  return (
    <div
      className={cn(FRAME_CLASS, className)}
      style={{ '--tab-bar-room': `${bar.height}px` } as CSSProperties}
    >
      {!wide ? (
        <TabBar
          ref={bar.ref}
          aria-label={props['aria-label']}
          aria-hidden={filled || undefined}
          inert={filled}
          data-filled={filled ? '' : undefined}
          data-covers-frames=""
          className={BAR_MOTION_CLASS}
        >
          {start.length > 0 && (
            <TabBarGroup>
              {start.map((tab) => (
                <BarTab
                  key={tab.id}
                  tab={tab}
                  current={tab.id === current}
                  onSelect={onSelect}
                />
              ))}
            </TabBarGroup>
          )}
          {end.map((tab) => (
            <BarTab
              key={tab.id}
              tab={tab}
              current={tab.id === current}
              onSelect={onSelect}
            />
          ))}
        </TabBar>
      ) : (
        <nav aria-label={props['aria-label']} className={NAV_CLASS}>
          <div className={START_CLASS}>
            {start.map((tab) => (
              <Tab
                key={tab.id}
                tab={tab}
                current={tab.id === current}
                onSelect={onSelect}
              />
            ))}
          </div>
          {end.length > 0 && (
            <div className={END_CLASS}>
              {end.map((tab) => (
                <Tab
                  key={tab.id}
                  tab={tab}
                  current={tab.id === current}
                  onSelect={onSelect}
                />
              ))}
            </div>
          )}
        </nav>
      )}
      <Current value={current}>
        <div className={PANELS_CLASS}>{children}</div>
      </Current>
    </div>
  );
}

export function TabShellPanel({
  id,
  bleed = false,
  className,
  children,
}: {
  readonly id: string;
  readonly bleed?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const shown = useContext(Current) === id;
  return (
    <section
      data-tab-panel={id}
      inert={!shown}
      className={cn(
        PANEL_CLASS,
        !bleed && ROOM_CLASS,
        !shown && 'invisible',
        className,
      )}
    >
      {children}
    </section>
  );
}
