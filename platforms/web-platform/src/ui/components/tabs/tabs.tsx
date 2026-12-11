import {
  Tabs as Primitive,
  TabsList as ListPrimitive,
  TabsPanel as PanelPrimitive,
  TabsTab as TabPrimitive,
  createTabsController,
} from '@ui-sdk/react/tabs';
import { InboxIcon } from 'lucide-react';
import {
  Children,
  createContext,
  use,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type UIEvent,
} from 'react';
import { cn } from '../../foundations/index.ts';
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
  FILL_PANEL_CLASS,
  PANELS_CLASS,
  PANEL_CLASS,
  SWIPE_PANEL_CLASS,
  TABS_LOOKS,
  TOP_CLASS,
  type TabsVariant,
} from './styles.ts';

/*
 * UI SDK's Tabs, drawn in the tokens. UI SDK does everything tabs do: the
 * selection, arrow keys, Home and End, one tab stop, and pairing each tab
 * with its panel for screen readers. This adds how they look and how they
 * move: a mark that slides from tab to tab, and `TabsPanels`, where a
 * swipe left or right goes to the next or the previous tab, the mark and
 * the row of tabs following the finger the whole way.
 */

type Shared = {
  readonly motion: TabsMotion;
  readonly value: string | null;
  readonly fill: boolean;
};

const TabsContext = createContext<Shared | null>(null);

// Whether a panel is in a `TabsPanels`, where it swipes.
const SwipeContext = createContext(false);

// The look of the list a tab is in.
const LookContext = createContext<TabsVariant>('pill');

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
     * For tabs that are a screen of their own. They fill the column they
     * are in, such as a `Page` with `scroll={false}`: the row of tabs
     * stays put, and each panel scrolls on its own and keeps its place, so
     * a short one never scrolls because another is long. Left off, the
     * panels are as tall as the tallest, and scroll with what is around,
     * the row of tabs staying at its top.
     * @defaultValue false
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
     * `pill` marks the selected tab with a round pill in a round muted
     * track. `line` underlines it on a hairline that runs the full width,
     * for tabs that are the top edge of the content under them.
     * `highlight` lights it with a pill of the primary color.
     * @defaultValue "pill"
     */
    readonly variant?: TabsVariant;
  };

export type TabsTabProps = Omit<
  ComponentProps<typeof TabPrimitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
  };

export type TabsPanelsProps = Omit<ComponentProps<'div'>, 'className'> &
  ClassName;

export type TabsPanelProps = Omit<
  ComponentProps<typeof PanelPrimitive>,
  'className' | 'children'
> &
  ClassName & {
    readonly children?: ReactNode;
    /** What the panel shows while it has no children, in place of "No content available". */
    readonly empty?: ReactNode;
  };

// Hands the parts the selected value, and tells the motion when it
// changes. Its effect runs after the parts', so they are bound by then.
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
 * The row of tabs, with the mark under the selected one. Right inside its
 * `Tabs`, it stays at the top while what is under it scrolls. `className`
 * is the frame's, around the row: where the app places and sizes it.
 */
export function TabsList({
  className,
  children,
  variant = 'pill',
  ...props
}: TabsListProps) {
  const { motion, fill } = useTabs('TabsList');
  const list = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (list.current === null || indicator.current === null) return;
    return motion.bindList(list.current, indicator.current);
  }, [motion]);
  const look = TABS_LOOKS[variant];
  return (
    <div data-slot="tabs-top" className={fill ? 'contents' : TOP_CLASS}>
      <div
        data-slot="tabs-frame"
        className={cn('relative', look.frame, className)}
      >
        <ListPrimitive
          {...props}
          ref={list}
          data-variant={variant}
          className={look.list}
        >
          <span
            ref={indicator}
            aria-hidden="true"
            data-slot="tabs-indicator"
            className={look.indicator}
          />
          <LookContext value={variant}>{children}</LookContext>
        </ListPrimitive>
      </div>
    </div>
  );
}

/**
 * A tab. Selecting it shows, or swipes to, the panel of the same `value`.
 * Its label is drawn a second time, in the selected color, clipped to the
 * mark; screen readers hear it once.
 */
export function TabsTab({ className, children, ...props }: TabsTabProps) {
  const look = TABS_LOOKS[use(LookContext)];
  return (
    <TabPrimitive
      {...props}
      data-value={props.value}
      className={cn(look.tab, className)}
    >
      {children}
      <span
        aria-hidden="true"
        data-slot="tabs-tab-selected"
        className={look.selected}
      >
        {children}
      </span>
    </TabPrimitive>
  );
}

/**
 * The panels side by side, to swipe between: a swipe left goes to the
 * next tab, a swipe right to the one before. Every panel stays drawn, so
 * the next one is there as the finger pulls it in.
 */
export function TabsPanels({
  className,
  onScrollCapture,
  ...props
}: TabsPanelsProps) {
  const { motion, value, fill } = useTabs('TabsPanels');
  const panels = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (panels.current === null) return;
    return motion.bindPanels(panels.current);
  }, [motion]);
  // Whether the panel in view has scrolled under the row of tabs.
  const [under, setUnder] = useState(false);
  const read = () => {
    const shown = [...(panels.current?.children ?? [])].find(
      (panel) =>
        panel instanceof HTMLElement && panel.dataset['value'] === value,
    );
    setUnder((shown?.scrollTop ?? 0) > 2);
  };
  useLayoutEffect(() => {
    if (fill) read();
  }, [fill, value]);
  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    onScrollCapture?.(event);
    if (fill) read();
  };
  return (
    <SwipeContext value={true}>
      <div
        {...props}
        ref={panels}
        onScrollCapture={onScroll}
        data-slot="tabs-panels"
        data-under={fill && under ? '' : undefined}
        className={cn(PANELS_CLASS, fill && FILL_PANELS_CLASS, className)}
      />
    </SwipeContext>
  );
}

/**
 * The content of the tab with the same `value`. On its own it shows only
 * while its tab is selected. In `TabsPanels` it is always drawn, beside
 * the others, and inert until its tab is selected, so neither a screen
 * reader nor Tab reaches a panel that is out of view. A panel with
 * nothing in it says so, rather than show a blank space.
 */
export function TabsPanel({
  className,
  children,
  empty,
  ...props
}: TabsPanelProps) {
  const { value, fill } = useTabs('TabsPanel');
  const swipes = use(SwipeContext);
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
      // UI SDK hides a panel that isn't selected; here it stays in view,
      // beside the others, made inert instead.
      render={(part) => <div {...part} hidden={undefined} />}
    >
      {content}
    </PanelPrimitive>
  );
}

// What a panel with no children shows.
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
