import { ChevronDownIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '../../components/drawer/index.ts';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '../../components/tabs/index.ts';
import { ListItem, ListText, ListTitle, rowClass } from '../list/index.ts';
import { cn } from '../../foundations/index.ts';
import { StatusDot } from '../status-dot/index.ts';
import type { StatusTone } from '../status-dot/index.ts';
import {
  BUTTON_CLASS,
  FACT_VALUE_CLASS,
  FRAME_CLASS,
  HEADING_CLASS,
  LINE_CLASS,
  LINE_LATE_CLASS,
  LINE_TEXT_CLASS,
  PANEL_CLASS,
  PANELS_CLASS,
  SECTIONS_CLASS,
  TABS_CLASS,
} from './styles.ts';

/** One tab of the drawer, and what it shows. */
export type TitleDrawerSection = {
  readonly name: string;
  readonly content: ReactNode;
};

export type TitleDrawerProps = {
  /** The name of the place: the screen's `h1`, and the drawer's title. */
  readonly title: string;
  /** What the dot before the line says. */
  readonly tone: StatusTone;
  /** One short line under the title, such as "2 Computers online". */
  readonly line: string;
  /** The drawer's tabs, the first one shown when it opens. */
  readonly sections: readonly [TitleDrawerSection, ...TitleDrawerSection[]];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
};

/**
 * The large title of a place, first in its `Header`, over a line on how it is.
 *
 * A press anywhere on the two opens a drawer with more about the place. The
 * drawer keeps one height, whichever of its tabs is shown.
 */
export function TitleDrawer({
  title,
  tone,
  line,
  sections,
  open,
  onOpenChange,
}: TitleDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className={FRAME_CLASS}>
        <h1 className={HEADING_CLASS}>
          <DrawerTrigger
            render={<button type="button" className={BUTTON_CLASS} />}
          >
            <span className="truncate">{title}</span>
            <ChevronDownIcon aria-hidden strokeWidth={2.25} />
          </DrawerTrigger>
        </h1>
        <p role="status" className={LINE_CLASS}>
          <StatusDot tone={tone} />
          <span key={line} className={LINE_TEXT_CLASS}>
            {line}
          </span>
        </p>
      </div>
      <DrawerContent>
        <DrawerTitle>{title}</DrawerTitle>
        <div className={SECTIONS_CLASS}>
          <Tabs fill defaultValue={sections[0].name} className={TABS_CLASS}>
            <TabsList className="flex w-full shrink-0">
              {sections.map(({ name }) => (
                <TabsTab key={name} value={name} className="flex-1">
                  {name}
                </TabsTab>
              ))}
            </TabsList>
            <TabsPanels className={PANELS_CLASS}>
              {sections.map(({ name, content }) => (
                <TabsPanel key={name} value={name} className={PANEL_CLASS}>
                  {content}
                </TabsPanel>
              ))}
            </TabsPanels>
          </Tabs>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export type TitleDrawerLoadingProps = {
  readonly title: string;
  /** What it waits for, such as "Connecting…", said only once the wait is long. */
  readonly line: string;
};

/** A `TitleDrawer` whose place is still loading: the title is there at once, where it stays. */
export function TitleDrawerLoading({ title, line }: TitleDrawerLoadingProps) {
  return (
    <div className={FRAME_CLASS}>
      <h1 className={HEADING_CLASS}>
        <span className={BUTTON_CLASS}>
          <span className="truncate">{title}</span>
          <ChevronDownIcon aria-hidden strokeWidth={2.25} />
        </span>
      </h1>
      <p role="status" className={cn(LINE_CLASS, LINE_LATE_CLASS)}>
        <StatusDot tone="busy" />
        <span className="truncate">{line}</span>
      </p>
    </div>
  );
}

export type TitleDrawerFactProps = {
  readonly name: string;
  /** Its value, or a small button. */
  readonly children: ReactNode;
};

/** One fact in a `List` about the place: its name, and its value at the end. */
export function TitleDrawerFact({ name, children }: TitleDrawerFactProps) {
  return (
    <ListItem>
      <div className={rowClass({ press: false })}>
        <ListText>
          <ListTitle>{name}</ListTitle>
        </ListText>
        <div className={FACT_VALUE_CLASS}>{children}</div>
      </div>
    </ListItem>
  );
}
