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
import { Button } from '../../components/button/index.ts';
import { Spinner } from '../../components/spinner/index.ts';
import { freshness } from '../freshness/index.ts';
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
  UPDATE_LINE_CLASS,
  UPDATE_PROBLEM_CLASS,
  UPDATE_SPINNER_CLASS,
  UPDATE_TITLE_CLASS,
} from './styles.ts';

/** One tab of the drawer, and what it shows. */
export type TitleDrawerSection = {
  readonly name: string;
  readonly content: ReactNode;
};

export type TitleDrawerProps = {
  /** The name of the place: the screen's `h1`, and the drawer's title. */
  readonly title: string;
  /** What the button is called, when the title alone isn't its own on the screen: "Assistant, on Ada-Mac". */
  readonly label?: string;
  /**
   * What the dot before the line says.
   *
   * `ready` draws none: what is well needs no mark.
   */
  readonly tone: StatusTone;
  /** One short line under the title, such as "All Computers", or `null` to say nothing and keep its room. */
  readonly line: string | null;
  /** The drawer's tabs, or one section shown with no tab. */
  readonly sections: readonly [TitleDrawerSection, ...TitleDrawerSection[]];
  /** The name of the tab shown when it opens: the first by default. */
  readonly opensOn?: string;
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
  label,
  tone,
  line,
  sections,
  opensOn = sections[0].name,
  open,
  onOpenChange,
}: TitleDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <div className={FRAME_CLASS}>
        <h1 className={HEADING_CLASS}>
          <DrawerTrigger
            render={
              <button
                type="button"
                aria-label={label}
                className={BUTTON_CLASS}
              />
            }
          >
            <span className="truncate">{title}</span>
            <ChevronDownIcon aria-hidden strokeWidth={2.25} />
          </DrawerTrigger>
        </h1>
        <p role="status" className={LINE_CLASS}>
          {line !== null && (
            <>
              {tone !== 'ready' && <StatusDot tone={tone} />}
              <span key={line} className={LINE_TEXT_CLASS}>
                {line}
              </span>
            </>
          )}
        </p>
      </div>
      <DrawerContent>
        <DrawerTitle>{title}</DrawerTitle>
        {sections.length === 1 ? (
          sections[0].content
        ) : (
          <div className={SECTIONS_CLASS}>
            <Tabs fill defaultValue={opensOn} className={TABS_CLASS}>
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
        )}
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

export type TitleDrawerUpdateProps = {
  /**
   * When it was released, as an ISO date.
   *
   * The update while one waits, else what runs. Left out when nobody knows.
   */
  readonly releasedAt?: string | undefined;
  /** The update that waits, or `null` for none. */
  readonly update: {
    /** What it does, such as "Todos will restart." */
    readonly line: string;
    readonly isUpdating: boolean;
    /** Why the last try failed, said in place of the line. */
    readonly problem: string | null;
  } | null;
  readonly check: {
    readonly isChecking: boolean;
    /** Why the last check failed, so nobody knows whether an update waits. */
    readonly problem: string | null;
  };
  readonly onCheck: () => void;
  readonly onUpdate: () => void;
};

const updateTitle = ({
  update,
  check,
}: Pick<TitleDrawerUpdateProps, 'update' | 'check'>) => {
  if (update !== null)
    return update.isUpdating ? 'Updating…' : 'Update available';
  if (check.isChecking) return 'Checking…';
  return check.problem === null ? 'Up to date' : 'Couldn’t check';
};

/**
 * Whether the place is up to date: the first row of a `List` about it.
 *
 * It says when it was released, and has the one button that fits: to check
 * for an update, or to start the one that waits.
 */
export function TitleDrawerUpdate({
  releasedAt,
  update,
  check,
  onCheck,
  onUpdate,
}: TitleDrawerUpdateProps) {
  const problem = update === null ? check.problem : update.problem;
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>
            <span className={UPDATE_TITLE_CLASS}>
              <span role="status">{updateTitle({ update, check })}</span>
              {update !== null && !update.isUpdating && (
                <StatusDot tone="waiting" />
              )}
            </span>
          </ListTitle>
          {problem === null ? (
            <span className={UPDATE_LINE_CLASS}>
              {releasedAt !== undefined && (
                <span>Released {freshness(Date.parse(releasedAt))}</span>
              )}
              {releasedAt !== undefined && update !== null && '. '}
              {update !== null && <span>{update.line}</span>}
            </span>
          ) : (
            <span role="alert" className={UPDATE_PROBLEM_CLASS}>
              {problem}
            </span>
          )}
        </ListText>
        {update === null ? (
          <Button
            variant="quiet"
            flush="end"
            size="sm"
            disabled={check.isChecking}
            onClick={onCheck}
          >
            Check for updates
          </Button>
        ) : update.isUpdating ? (
          <Spinner aria-hidden className={UPDATE_SPINNER_CLASS} />
        ) : (
          <Button variant="secondary" size="sm" onClick={onUpdate}>
            Update
          </Button>
        )}
      </div>
    </ListItem>
  );
}
