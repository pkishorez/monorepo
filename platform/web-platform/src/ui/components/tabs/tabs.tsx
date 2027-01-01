import {
  Tabs as Primitive,
  TabsList as ListPrimitive,
  TabsPanel as PanelPrimitive,
  TabsTab as TabPrimitive,
  createTabsController,
} from '@ui-sdk/react/tabs';
import {
  GestureProvider,
  GestureZone,
  useGesture,
  useSwipe,
} from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { InboxIcon } from 'lucide-react';
import {
  Children,
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type UIEvent,
} from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { ScreenSwipes } from '../shared/index.ts';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '../empty/index.ts';
import { createTabsMotion, type Select, type TabsMotion } from './motion.ts';
import {
  FILL_CLASS,
  FILL_PANELS_CLASS,
  FILL_ZONE_CLASS,
  FILL_PANEL_CLASS,
  PANELS_CLASS,
  PANEL_CLASS,
  SWIPE_PANEL_CLASS,
  FRAME_CLASS,
  INDICATOR_CLASS,
  LINE_FRAME_CLASS,
  LINE_INDICATOR_CLASS,
  LINE_LIST_CLASS,
  LINE_TAB_CLASS,
  LIST_CLASS,
  SELECTED_CLASS,
  TAB_CLASS,
  TOP_CLASS,
} from './styles.ts';

type Shared = {
  readonly motion: TabsMotion;
  readonly value: string | null;
  readonly fill: boolean;
};

const TabsContext = createContext<Shared | null>(null);

export type TabsLook = 'pill' | 'line';

const LookContext = createContext<TabsLook>('pill');

const InPanelsContext = createContext(false);

const useTabs = (part: string): Shared => {
  const shared = use(TabsContext);
  if (shared === null) throw new Error(`${part} must be inside Tabs.`);
  return shared;
};

type ClassName = {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

export type TabsProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
    /**
     * For tabs that are a screen of their own, off by default.
     *
     * They fill their column, such as a `Page` with `scroll={false}`, and
     * each panel scrolls on its own. Off, the panels are as tall as the
     * tallest and scroll with what is around them.
     */
    readonly fill?: boolean;
  };

export type TabsListProps = Omit<
  ComponentProps<typeof ListPrimitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
    /**
     * `pill`, the default, in a muted track; `line` for plain words with a
     * line under the chosen one, for many names in a drawer full of controls.
     */
    readonly look?: TabsLook;
  };

export type TabsTabProps = Omit<
  ComponentProps<typeof TabPrimitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
  };

export type TabsPanelsProps = Omit<ComponentProps<'div'>, 'className'> &
  ClassName & {
    /**
     * Whether a swipe may start anywhere on the Stack or Trail screen they are
     * in, its header and its dock too: false by default, only on the panels.
     *
     * For the one row of tabs a screen is about. While that screen keeps one
     * that was closed, a swipe left brings that back first.
     */
    readonly anywhere?: boolean;
  };

export type TabsPanelProps = Omit<
  ComponentProps<typeof PanelPrimitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
    /** What the panel shows while it has no children, in place of "No content available". */
    readonly empty?: ReactNode;
  };

function Provider({
  motion,
  select,
  value,
  fill,
  children,
}: Shared & { readonly select: Select; readonly children: ReactNode }) {
  useLayoutEffect(() => {
    motion.select = select;
  });
  useLayoutEffect(() => motion.show(value), [motion, value]);
  return <TabsContext value={{ motion, value, fill }}>{children}</TabsContext>;
}

/**
 * Sections of content, one shown at a time: a `TabsList` of `TabsTab`s,
 * then the panels, in a `TabsPanels` to swipe between them.
 */
export function Tabs({
  className,
  children,
  controller,
  fill = false,
  ...props
}: TabsProps) {
  const [own] = useState(() => createTabsController());
  const [motion] = useState(createTabsMotion);
  const control = controller ?? own;
  const select: Select = (value, event) => {
    control.select(value, { event });
  };
  return (
    <Primitive
      {...props}
      controller={control}
      onValueChange={(value, details) => {
        if (details.event?.type !== 'scrollend') feedback('change');
        props.onValueChange?.(value, details);
      }}
      data-tabs=""
      className={cn('flex flex-col gap-4', fill && FILL_CLASS, className)}
    >
      {(state) => (
        <Provider
          motion={motion}
          select={select}
          value={state.value}
          fill={fill}
        >
          {children}
        </Provider>
      )}
    </Primitive>
  );
}

/**
 * The row of tabs, with the mark under the selected one.
 *
 * Right inside its `Tabs`, it stays at the top while what is under it
 * scrolls. `className` is the frame's, around the row.
 */
export function TabsList({
  look = 'pill',
  className,
  children,
  ...props
}: TabsListProps) {
  const isLine = look === 'line';
  const { motion, fill } = useTabs('TabsList');
  const list = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (list.current === null || indicator.current === null) return;
    return motion.bindList(list.current, indicator.current);
  }, [motion]);
  return (
    <div data-slot="tabs-top" className={fill ? 'contents' : TOP_CLASS}>
      <div
        data-slot="tabs-frame"
        className={cn(isLine ? LINE_FRAME_CLASS : FRAME_CLASS, className)}
      >
        <ListPrimitive
          {...props}
          ref={list}
          className={isLine ? LINE_LIST_CLASS : LIST_CLASS}
        >
          <span
            ref={indicator}
            aria-hidden="true"
            data-slot="tabs-indicator"
            className={isLine ? LINE_INDICATOR_CLASS : INDICATOR_CLASS}
          />
          <LookContext value={look}>{children}</LookContext>
        </ListPrimitive>
      </div>
    </div>
  );
}

/**
 * A tab that shows, or swipes to, the panel of the same `value`.
 */
export function TabsTab({ className, children, ...props }: TabsTabProps) {
  const isLine = use(LookContext) === 'line';
  return (
    <TabPrimitive
      {...props}
      data-value={props.value}
      className={cn(isLine ? LINE_TAB_CLASS : TAB_CLASS, className)}
    >
      {children}
      <span
        aria-hidden="true"
        data-slot="tabs-tab-selected"
        className={SELECTED_CLASS}
      >
        {children}
      </span>
    </TabPrimitive>
  );
}

/**
 * The panels side by side, to swipe between.
 *
 * A swipe left goes to the next tab, a swipe right to the one before.
 */
export function TabsPanels({
  anywhere = false,
  className,
  children,
  onScrollCapture,
  ...props
}: TabsPanelsProps) {
  const { motion, value, fill } = useTabs('TabsPanels');
  const screen = use(ScreenSwipes);
  const isOnScreen = anywhere && screen !== null;
  const panels = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (panels.current === null) return;
    return motion.bindPanels(panels.current);
  }, [motion]);
  const [scrolledUnderRow, setScrolledUnderRow] = useState(false);
  const readScrolledUnderRow = () => {
    const shown = [...(panels.current?.children ?? [])].find(
      (panel) =>
        panel instanceof HTMLElement && panel.dataset['value'] === value,
    );
    setScrolledUnderRow((shown?.scrollTop ?? 0) > 2);
  };
  useLayoutEffect(() => {
    if (fill) readScrolledUnderRow();
  }, [fill, value]);
  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    onScrollCapture?.(event);
    if (fill) readScrolledUnderRow();
  };
  const zone = fill ? FILL_ZONE_CLASS : undefined;
  const swiped = (
    <>
      <PanelsSwipe
        motion={motion}
        value={value}
        count={Children.count(children)}
        isLeftTaken={isOnScreen && screen.bringsBack}
      />
      <div
        {...props}
        ref={panels}
        onScrollCapture={onScroll}
        data-slot="tabs-panels"
        data-under={fill && scrolledUnderRow ? '' : undefined}
        className={cn(PANELS_CLASS, fill && FILL_PANELS_CLASS, className)}
      >
        {children}
      </div>
    </>
  );
  return (
    <InPanelsContext value={true}>
      {isOnScreen ? (
        <div className={zone}>{swiped}</div>
      ) : (
        <GestureProvider>
          <GestureZone className={zone}>{swiped}</GestureZone>
        </GestureProvider>
      )}
    </InPanelsContext>
  );
}

type Way = 'left' | 'right';

function PanelsSwipe({
  motion,
  value,
  count,
  isLeftTaken,
}: {
  readonly motion: TabsMotion;
  readonly value: string | null;
  readonly count: number;
  readonly isLeftTaken: boolean;
}) {
  const [ways, setWays] = useState({ left: false, right: false });
  useEffect(() => {
    const left = motion.canSwipe('left');
    const right = motion.canSwipe('right');
    setWays((now) =>
      now.left === left && now.right === right ? now : { left, right },
    );
  }, [motion, value, count]);
  const owner = useRef<Way | null>(null);
  const moved = useRef(false);
  const swipeOf = (way: Way) => {
    const sign = way === 'right' ? 1 : -1;
    const drop = (at?: SwipeRelease) => {
      if (owner.current !== way) return;
      owner.current = null;
      motion.drop(sign * (at?.velocity ?? 0));
    };
    return {
      enabled: ways[way] && !(way === 'left' && isLeftTaken),
      direction: way,
      fingers: 1,
      onStart: () => {
        owner.current = way;
        moved.current = true;
        motion.grab();
      },
      onCommit: drop,
      onCancel: (_reason: unknown, at?: SwipeRelease) => drop(at),
    } as const;
  };
  const left = useSwipe(swipeOf('left'));
  const right = useSwipe(swipeOf('right'));
  useEffect(
    () =>
      left.along.on('change', (along) => {
        if (owner.current === 'left') motion.pull(-along);
      }),
    [left.along, motion],
  );
  useEffect(
    () =>
      right.along.on('change', (along) => {
        if (owner.current === 'right') motion.pull(along);
      }),
    [right.along, motion],
  );
  useGesture({
    onStart: () => {
      moved.current = false;
      motion.hold(true);
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
      motion.hold(false);
    },
  });
  return null;
}

/**
 * The content of the tab with the same `value`.
 *
 * On its own it shows only while its tab is selected. In `TabsPanels` it
 * is always drawn, and inert until its tab is selected. A panel with
 * nothing in it says so.
 */
export function TabsPanel({
  className,
  children,
  empty,
  ...props
}: TabsPanelProps) {
  const { value, fill } = useTabs('TabsPanel');
  const swipes = use(InPanelsContext);
  const content =
    Children.toArray(children).length > 0 ? children : (empty ?? <NoContent />);
  if (!swipes) {
    return (
      <PanelPrimitive
        {...props}
        data-value={props.value}
        className={cn(
          PANEL_CLASS,
          fill && cn(FILL_PANEL_CLASS, 'flex-1'),
          className,
        )}
      >
        {content}
      </PanelPrimitive>
    );
  }
  return (
    <PanelPrimitive
      {...props}
      keepMounted
      data-value={props.value}
      inert={value !== props.value}
      className={cn(SWIPE_PANEL_CLASS, fill && FILL_PANEL_CLASS, className)}
      render={(part) => <div {...part} hidden={undefined} />}
    >
      {content}
    </PanelPrimitive>
  );
}

function NoContent() {
  return (
    <Empty>
      <EmptyIcon>
        <InboxIcon aria-hidden="true" />
      </EmptyIcon>
      <EmptyTitle>No content available</EmptyTitle>
      <EmptyDescription>There is nothing in this tab yet.</EmptyDescription>
    </Empty>
  );
}
