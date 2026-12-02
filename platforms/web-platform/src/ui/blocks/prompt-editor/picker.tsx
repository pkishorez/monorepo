import {
  createTriggerMenuController,
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuEmpty,
  TriggerMenuGroup,
  TriggerMenuGroupLabel,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
} from '@ui-sdk/react/trigger-menu';
import type {
  TextEditorAdapter,
  TriggerDefinition,
  TriggerMatch,
  TriggerMenuData,
  TriggerMenuDataGroup,
  TriggerMenuDataItem,
  TriggerMenuOpenChangeReason,
} from '@ui-sdk/react/trigger-menu';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BAR_CLASS,
  BAR_CHEVRON_CLASS,
  CHOICE_CLASS,
  CHOICE_DESCRIPTION_CLASS,
  CHOICE_MARK_CLASS,
  CHOICE_NAME_CLASS,
  COUNT_CLASS,
  EMPTY_CLASS,
  GROUP_LABEL_CLASS,
  HEAD_CLASS,
  HIDDEN_CLASS,
  LIST_CLASS,
  MINIMIZE_CLASS,
  PICKER_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * The picker over the composer. While the caret is in a word that starts
 * with a trigger's character, it shows above the box the editor sits in,
 * as wide as it: typed, or tapped or arrowed back into. Typing narrows the
 * items, set out in their groups; ↑ and ↓, or Ctrl+N and Ctrl+P on a Mac,
 * move; Enter or Tab picks; Escape closes; a tap or a click picks. What is
 * picked goes in as a chip. Its head names the list and counts what
 * matches, and minimizes it to a bar that stays above the box, out of the
 * way, until it is tapped open again or the prompt is sent. UI SDK's
 * Trigger Menu does the matching, the keys and the placing, through the
 * editor's adapter; this says what each trigger lists and draws it.
 */

/** One thing a trigger offers. */
export type PromptItem = {
  /** What identifies it, and what its chip reports. */
  readonly value: string;
  /** Its name: shown, matched as typed, and by default its chip's words. */
  readonly label: string;
  /** What it does, in a line under its name. */
  readonly description?: string;
  /** More words that find it. */
  readonly keywords?: ReadonlyArray<string>;
  /**
   * The heading it is listed under. Groups show in the order their first
   * item comes; items with none come first, under no heading.
   */
  readonly group?: string;
};

/** A character that opens a picker of items, and how a picked one shows. */
export type PromptTrigger = {
  /** The character typed at the start of a word: `/`. */
  readonly char: string;
  /** What its chips are, as `chips()` reports them: `skill`. */
  readonly kind: string;
  /** What the list is called, at its head and for a screen reader: "Skills". */
  readonly label: string;
  /**
   * What it offers: a list, narrowed as the person types, or a loader
   * given what they typed after the character, aborted when they type on.
   */
  readonly items:
    | ReadonlyArray<PromptItem>
    | ((
        query: string,
        signal: AbortSignal,
      ) => Promise<ReadonlyArray<PromptItem>>);
  /**
   * The chip a picked item becomes: what it shows, and what it puts in
   * the text and is sent as. By default both are the character and the
   * label: `/review`.
   */
  readonly chip?: (item: PromptItem) => {
    readonly label: string;
    readonly text: string;
  };
};

/** An item as the menu lists it, the caller's own kept beside it. */
type Choice = TriggerMenuDataItem & { readonly item: PromptItem };

type Entry = Choice | TriggerMenuDataGroup;

const choiceOf = (item: PromptItem): Choice => ({
  value: item.value,
  label: item.label,
  keywords: [...(item.keywords ?? [])],
  item,
});

const choicesOf = (items: ReadonlyArray<PromptItem>): TriggerMenuData => {
  const loose: Array<Choice> = [];
  const groups = new Map<string, Array<Choice>>();
  for (const item of items) {
    if (item.group === undefined) {
      loose.push(choiceOf(item));
      continue;
    }
    const group = groups.get(item.group) ?? [];
    group.push(choiceOf(item));
    groups.set(item.group, group);
  }
  return [
    ...loose,
    ...[...groups].map(([label, choices]): TriggerMenuDataGroup => ({
      type: 'group',
      label,
      items: choices,
    })),
  ];
};

/** A trigger as UI SDK's menu reads it: a picked item goes in as a chip. */
const definitionOf = (trigger: PromptTrigger): TriggerDefinition => {
  const { items } = trigger;
  return {
    char: trigger.char,
    boundary: 'word',
    type: trigger.kind,
    items:
      typeof items === 'function'
        ? async (query, { signal }) => choicesOf(await items(query, signal))
        : choicesOf(items),
    insert: (picked) => {
      const { item } = picked as Choice;
      const words = `${trigger.char}${item.label}`;
      const chip = trigger.chip?.(item) ?? { label: words, text: words };
      return {
        type: trigger.kind,
        value: item.value,
        label: chip.label,
        data: { text: chip.text },
      };
    },
  };
};

const isGroup = (entry: Entry): entry is TriggerMenuDataGroup =>
  'type' in entry && entry.type === 'group';

const countOf = (entries: ReadonlyArray<Entry>): number =>
  entries.reduce(
    (sum, entry) =>
      sum +
      (isGroup(entry)
        ? countOf(entry.items as unknown as ReadonlyArray<Entry>)
        : 1),
    0,
  );

/** How many of a list's items `query` finds, as the menu narrows them; null for a loader's. */
const folded = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const matching = (trigger: PromptTrigger, query: string): number | null => {
  if (typeof trigger.items === 'function') return null;
  const wanted = folded(query.trim());
  return trigger.items.filter((item) =>
    [item.label, ...(item.keywords ?? [])].some((word) =>
      folded(word).includes(wanted),
    ),
  ).length;
};

/** Closes that leave the word: the picker stays shut until the caret leaves it. */
const LEFT: ReadonlySet<TriggerMenuOpenChangeReason> = new Set([
  'escape-key',
  'outside-press',
  'close-press',
]);

/** A press that leaves the editor's caret where it is. */
const keepCaret = (event: MouseEvent) => event.preventDefault();

/** The word the caret is in, while the picker may show for it. */
type Shown = { readonly match: TriggerMatch; readonly query: string };

/** The picker over `adapter`'s editor, for `triggers`, shown above `box`. */
export function Picker({
  adapter,
  triggers,
  box,
}: {
  readonly adapter: TextEditorAdapter;
  readonly triggers: ReadonlyArray<PromptTrigger>;
  readonly box: HTMLElement | null;
}) {
  const controller = useMemo(() => createTriggerMenuController(), []);
  const definitions = useMemo(() => triggers.map(definitionOf), [triggers]);
  const byChar = useMemo(
    () => new Map(triggers.map((trigger) => [trigger.char, trigger])),
    [triggers],
  );
  const [shown, setShown] = useState<Shown | null>(null);
  const [minimized, setMinimized] = useState(false);
  const left = useRef<number | null>(null);

  const read = useCallback(() => {
    const match = controller.getMatch();
    if (match === null || match.start !== left.current) left.current = null;
    if (match === null || adapter.selection() === null || left.current !== null)
      return setShown(null);
    const typed = match.end - match.start - match.trigger.length;
    const query = adapter.textBefore(Math.max(0, typed))?.text ?? '';
    setShown((now) =>
      now !== null &&
      now.match.start === match.start &&
      now.match.trigger === match.trigger &&
      now.query === query
        ? now
        : { match, query },
    );
  }, [adapter, controller]);

  useEffect(() => {
    const later = () => queueMicrotask(read);
    const back = () => {
      if (controller.getMatch() === null)
        controller.setOpen(true, { reason: 'caret-move' });
      later();
    };
    const stop = adapter.subscribe((change) =>
      change.type === 'selection' ? back() : later(),
    );
    const field = adapter.element;
    const form = field?.closest('form');
    const sent = () => setMinimized(false);
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') later();
    };
    field?.addEventListener('focusin', back);
    field?.addEventListener('focusout', later);
    field?.addEventListener('keydown', key);
    form?.addEventListener('submit', sent);
    return () => {
      stop();
      field?.removeEventListener('focusin', back);
      field?.removeEventListener('focusout', later);
      field?.removeEventListener('keydown', key);
      form?.removeEventListener('submit', sent);
    };
  }, [adapter, controller, read]);

  const trigger = shown === null ? undefined : byChar.get(shown.match.trigger);
  const label = trigger?.label ?? '';
  const open = shown !== null && !minimized;

  return (
    <>
      <TriggerMenu
        editor={adapter}
        triggers={definitions}
        controller={controller}
        open={open}
        onOpenChange={(next, details) => {
          if (!next && LEFT.has(details.reason))
            left.current = controller.getMatch()?.start ?? null;
          read();
        }}
        loop
      >
        <TriggerMenuStatus className={HIDDEN_CLASS} />
        <TriggerMenuContent
          className={PICKER_CLASS}
          anchor={box}
          side="top"
          align="start"
          sideOffset={8}
        >
          {(state) => (
            <>
              <Head
                label={label}
                count={countOf(state.items as ReadonlyArray<Entry>)}
              >
                <button
                  type="button"
                  className={MINIMIZE_CLASS}
                  aria-label={`Minimize ${label.toLowerCase()}`}
                  aria-expanded
                  onMouseDown={keepCaret}
                  onClick={() => setMinimized(true)}
                >
                  <ChevronDownIcon aria-hidden />
                </button>
              </Head>
              <TriggerMenuList
                className={LIST_CLASS}
                render={(props) => <div {...props} aria-label={label} />}
              >
                {(listed) =>
                  (listed.items as ReadonlyArray<Entry>).map((entry) =>
                    isGroup(entry) ? (
                      <TriggerMenuGroup key={`group-${entry.label ?? ''}`}>
                        {entry.label !== undefined && (
                          <TriggerMenuGroupLabel className={GROUP_LABEL_CLASS}>
                            {entry.label}
                          </TriggerMenuGroupLabel>
                        )}
                        {(entry.items as unknown as ReadonlyArray<Choice>).map(
                          (choice) => (
                            <Row
                              key={choice.item.value}
                              item={choice.item}
                              mark={listed.trigger ?? ''}
                            />
                          ),
                        )}
                      </TriggerMenuGroup>
                    ) : (
                      <Row
                        key={entry.item.value}
                        item={entry.item}
                        mark={listed.trigger ?? ''}
                      />
                    ),
                  )
                }
              </TriggerMenuList>
              <TriggerMenuEmpty className={EMPTY_CLASS}>
                No matching {label.toLowerCase()}
              </TriggerMenuEmpty>
            </>
          )}
        </TriggerMenuContent>
      </TriggerMenu>
      {shown !== null &&
        minimized &&
        trigger !== undefined &&
        box !== null &&
        createPortal(
          <button
            type="button"
            className={BAR_CLASS}
            aria-label={`Show ${label.toLowerCase()}`}
            aria-expanded={false}
            onMouseDown={keepCaret}
            onClick={() => setMinimized(false)}
          >
            <Head
              label={label}
              count={matching(trigger, shown.query)}
              available
            >
              <span className={BAR_CHEVRON_CLASS}>
                <ChevronUpIcon aria-hidden />
              </span>
            </Head>
          </button>,
          box,
        )}
    </>
  );
}

/** The list's name, how many it holds, and a control at the end. */
function Head({
  label,
  count,
  available = false,
  children,
}: {
  readonly label: string;
  readonly count: number | null;
  /** Says the count is what is there to show: "5 available". */
  readonly available?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={HEAD_CLASS}>
      <span className={TITLE_CLASS}>{label}</span>
      {count !== null && (
        <span className={COUNT_CLASS}>
          {available ? `${count} available` : count}
        </span>
      )}
      {children}
    </div>
  );
}

/** One item: the trigger's character and its name, and what it does under it. */
function Row({
  item,
  mark,
}: {
  readonly item: PromptItem;
  readonly mark: string;
}) {
  return (
    <TriggerMenuItem
      value={item.value}
      label={item.label}
      className={CHOICE_CLASS}
    >
      <span className={CHOICE_NAME_CLASS}>
        <span className={CHOICE_MARK_CLASS}>{mark}</span>
        {item.label}
      </span>
      {item.description !== undefined && (
        <span className={CHOICE_DESCRIPTION_CLASS}>{item.description}</span>
      )}
    </TriggerMenuItem>
  );
}
