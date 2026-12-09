import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  BADGE_CLASS,
  END_CLASS,
  FOOT_CLASS,
  FRAME_CLASS,
  LABEL_CLASS,
  NAV_CLASS,
  PANEL_CLASS,
  PANELS_CLASS,
  PILL_CLASS,
  START_CLASS,
  TAB_CLASS,
  WIDE,
} from './styles.ts';
import { CapsuleBar } from './capsule.tsx';

/*
 * An app made of a few places side by side, as a phone app's tab bar has
 * them: a bar of tabs at the foot of a phone, a rail of them down the left
 * from `md`, and the current tab's panel filling the rest.
 *
 * The app says which tab is current and which panels exist. A panel stays
 * drawn while its tab is not current, only hidden and inert, so what it
 * holds, such as a frame, keeps its place and is never loaded again; the
 * app decides which panels to keep, and draws one only once it is wanted.
 */

export type TabShellTab = {
  /** What `current` names it by, and its `TabShellPanel`'s `id`. */
  readonly id: string;
  /** Its name, under its icon. */
  readonly label: string;
  /** What a screen reader and a pointer's `title` say, when more than the label: "Notes on Ada-MacBook". */
  readonly description?: string;
  /** A Lucide icon, or anything as small, drawn at 20px. */
  readonly icon: ReactNode;
  /** A StatusDot on the icon's corner, only for a state worth saying. */
  readonly badge?: ReactNode;
  /** Whether it sits at the end, always in view: at the bar's end on a phone, at the rail's foot from `md`. */
  readonly end?: boolean;
};

export type TabShellProps = {
  /** What a screen reader calls the tabs: "Connect". */
  readonly 'aria-label': string;
  readonly tabs: ReadonlyArray<TabShellTab>;
  /** The id of the tab whose panel shows. */
  readonly current: string;
  /** A tab was pressed. */
  readonly onSelect: (id: string) => void;
  /** Under the rail's last tab from `md`, such as the account's avatar; not drawn on a phone. */
  readonly foot?: ReactNode;
  /** Added to the frame, to size it other than to the screen, as a preview does. */
  readonly className?: string;
  /** The panels: `TabShellPanel`s, one for each tab the app keeps. */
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

/** Whether the tabs stand in a rail at the left, from `md`, rather than in a bar at the foot. */
export function useTabShell(): { readonly wide: boolean } {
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

/** The frame: the tabs, and the panels the app keeps. */
export function TabShell({
  tabs,
  current,
  onSelect,
  foot,
  className,
  children,
  ...props
}: TabShellProps) {
  const start = tabs.filter((tab) => tab.end !== true);
  const end = tabs.filter((tab) => tab.end === true);
  const { wide } = useTabShell();
  return (
    <div className={cn(FRAME_CLASS, className)}>
      {!wide ? (
        <CapsuleBar
          label={props['aria-label']}
          start={start}
          end={end}
          current={current}
          onSelect={onSelect}
        />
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
          {foot !== undefined && foot !== null && (
            <div className={FOOT_CLASS}>{foot}</div>
          )}
        </nav>
      )}
      <Current value={current}>
        <div className={PANELS_CLASS}>{children}</div>
      </Current>
    </div>
  );
}

/**
 * One tab's panel. Drawn while its tab is current; kept, hidden and inert,
 * while another is, so nothing in it starts again when it is current once
 * more.
 */
export function TabShellPanel({
  id,
  className,
  children,
}: {
  readonly id: string;
  /** Added to the panel, to lay out what it holds. */
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const shown = useContext(Current) === id;
  return (
    <section
      data-tab-panel={id}
      hidden={!shown}
      inert={!shown}
      className={cn(PANEL_CLASS, className)}
    >
      {children}
    </section>
  );
}
