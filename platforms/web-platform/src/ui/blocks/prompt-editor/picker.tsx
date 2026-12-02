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
  TriggerMenuData,
  TriggerMenuDataGroup,
  TriggerMenuDataItem,
  TriggerMenuOpenChangeReason,
} from '@ui-sdk/react/trigger-menu';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  CSSProperties,
  MouseEvent,
  PointerEvent as PressEvent,
  ReactNode,
} from 'react';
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
    pattern: QUERY,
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

/** Closes that dismiss the word: it stays shut until the caret comes back into it. */
const DISMISSED: ReadonlySet<TriggerMenuOpenChangeReason> = new Set([
  'escape-key',
  'outside-press',
  'close-press',
]);

/** What a query may hold: UI SDK's letters, digits, `_`, `-` and `.`, and `:` and `/` for names such as `codex:rescue`. */
const QUERY = /[\p{L}\p{N}\p{M}_\-.:/]/u;

/** How far back from the caret a word is looked for: UI SDK's 50 characters, and the trigger's. */
const LOOK_BACK = 52;

/** What may stand right before a trigger's character, besides a space. */
const OPENERS = new Set(['(', '[', '{', '"', "'", '￼']);

/** The word the caret is in, from a trigger's character at the start of a word. */
type Word = {
  readonly trigger: string;
  readonly start: number;
  readonly query: string;
};

/**
 * The word the caret is in, read from the text as UI SDK's menu matches
 * it, so the picker never depends on whether the menu saw it typed: a
 * keyboard composing a word, as phones' do, types past the menu, and a
 * dismissed menu only comes back for a key.
 */
const wordAt = (
  adapter: TextEditorAdapter,
  chars: ReadonlySet<string>,
): Word | null => {
  const selection = adapter.selection();
  if (selection === null || selection.start !== selection.end) return null;
  const before = adapter.textBefore(LOOK_BACK);
  if (before === null) return null;
  const { text, offset } = before;
  for (let at = text.length - 1; at >= 0; at--) {
    const char = text[at] ?? '';
    const bounded =
      offset + at === 0 ||
      (at > 0 &&
        (/\s/.test(text[at - 1] ?? '') || OPENERS.has(text[at - 1] ?? '')));
    if (chars.has(char) && bounded)
      return { trigger: char, start: offset + at, query: text.slice(at + 1) };
    if (!chars.has(char) && !QUERY.test(char)) return null;
  }
  return null;
};

const sameWord = (one: Word | null, two: Word | null) =>
  one === two ||
  (one !== null &&
    two !== null &&
    one.trigger === two.trigger &&
    one.start === two.start &&
    one.query === two.query);

/** Inside the picker, its bar or the editor: a press there is not outside. */
const PICKER = '[data-prompt-picker]';

/**
 * A control on the picker. A press keeps the caret in the editor, as UI
 * SDK's menu keeps it there by refusing the press; on a touch screen that
 * refusal also takes the click away, so it acts as the press lifts.
 */
const pressed = (act: () => void) => ({
  onPointerDown: (event: PressEvent) => event.preventDefault(),
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
  onPointerUp: act,
  onClick: act,
});

/** The gap between the box and the picker over it, in pixels. */
const GAP = 8;

/** The least room the picker takes over the box, however little the screen shows. */
const LEAST_ROOM = 160;

/**
 * Where the picker goes: its bottom edge just over `box`, as wide as it,
 * no taller than the room the screen shows above it. Measured here, not
 * by UI SDK's placing, which reads the room from the visual viewport: on
 * a phone with the keyboard up it can find none above and flip the
 * picker under the box, behind the keyboard.
 */
const placeOver = (box: HTMLElement): CSSProperties => {
  const rect = box.getBoundingClientRect();
  const shownFrom = Math.max(0, window.visualViewport?.offsetTop ?? 0);
  return {
    '--picker-top': `${rect.top - GAP}px`,
    '--picker-left': `${rect.left}px`,
    '--picker-width': `${rect.width}px`,
    '--picker-room': `${Math.max(LEAST_ROOM, rect.top - GAP * 2 - shownFrom)}px`,
  } as CSSProperties;
};

/** Keeps the picker's place over `box` while it is open, as the box and the screen move. */
const usePlace = (box: HTMLElement | null, open: boolean) => {
  const [place, setPlace] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    if (!open || box === null) return;
    const measure = () => setPlace(placeOver(box));
    measure();
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    resized?.observe(box);
    const visual = window.visualViewport;
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    visual?.addEventListener('resize', measure);
    visual?.addEventListener('scroll', measure);
    return () => {
      resized?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      visual?.removeEventListener('resize', measure);
      visual?.removeEventListener('scroll', measure);
    };
  }, [box, open]);
  return place;
};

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
  const chars = useMemo(() => new Set(byChar.keys()), [byChar]);
  const [shown, setShown] = useState<Word | null>(null);
  const [minimized, setMinimized] = useState(false);
  const dismissed = useRef<number | null>(null);
  const checking = useRef(false);

  const check = useCallback(() => {
    if (checking.current) return;
    checking.current = true;
    try {
      const word = wordAt(adapter, chars);
      if (word === null || word.start !== dismissed.current)
        dismissed.current = null;
      if (word === null || dismissed.current !== null) {
        setShown(null);
        return;
      }
      const tracked = controller.getMatch();
      if (
        tracked === null ||
        tracked.start !== word.start ||
        tracked.query !== word.query
      ) {
        if (tracked !== null) controller.close({ reason: 'imperative' });
        controller.setOpen(true, { reason: 'imperative' });
      }
      setShown((now) => (sameWord(now, word) ? now : word));
    } finally {
      checking.current = false;
    }
  }, [adapter, chars, controller]);

  const dismiss = useCallback(() => {
    dismissed.current = wordAt(adapter, chars)?.start ?? null;
    check();
  }, [adapter, chars, check]);

  useEffect(() => {
    let queued = false;
    const later = () => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        check();
      });
    };
    const moved = () => {
      dismissed.current = null;
      later();
    };
    const stop = adapter.subscribe((change) =>
      change.type === 'selection' ? moved() : later(),
    );
    const field = adapter.element;
    const form = field?.closest('form');
    const sent = () => setMinimized(false);
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    const outside = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target === null || field?.contains(target) || target.closest(PICKER))
        return;
      dismiss();
    };
    field?.addEventListener('focusin', moved);
    field?.addEventListener('focusout', later);
    field?.addEventListener('keydown', key, true);
    document.addEventListener('pointerdown', outside, true);
    form?.addEventListener('submit', sent);
    return () => {
      stop();
      field?.removeEventListener('focusin', moved);
      field?.removeEventListener('focusout', later);
      field?.removeEventListener('keydown', key, true);
      document.removeEventListener('pointerdown', outside, true);
      form?.removeEventListener('submit', sent);
    };
  }, [adapter, check, dismiss]);

  const trigger = shown === null ? undefined : byChar.get(shown.trigger);
  const label = trigger?.label ?? '';
  const open = shown !== null && !minimized;
  const place = usePlace(box, open);

  return (
    <>
      <TriggerMenu
        editor={adapter}
        triggers={definitions}
        controller={controller}
        open={open}
        onOpenChange={(next, details) => {
          if (!next && DISMISSED.has(details.reason)) dismiss();
          else check();
        }}
        loop
      >
        <TriggerMenuStatus className={HIDDEN_CLASS} />
        <TriggerMenuContent
          className={PICKER_CLASS}
          style={place}
          data-prompt-picker=""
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
                  {...pressed(() => setMinimized(true))}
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
            data-prompt-picker=""
            aria-label={`Show ${label.toLowerCase()}`}
            aria-expanded={false}
            {...pressed(() => setMinimized(false))}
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
