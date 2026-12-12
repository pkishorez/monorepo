import type { TextEditorAdapter } from '@ui-sdk/react/trigger-menu';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  BAR_CHEVRON_CLASS,
  BAR_CLASS,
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
   * The heading it is listed under.
   *
   * Groups show in the order their first item comes; items with none
   * come first, under no heading.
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
   * the text and is sent as.
   *
   * By default both are the character and the
   * label: `/review`.
   */
  readonly chip?: (item: PromptItem) => {
    readonly label: string;
    readonly text: string;
  };
};

const QUERY = /[\p{L}\p{N}\p{M}_\-.:/]/u;

const LOOK_BACK = 52;

const CHIP_STAND_IN = '\uFFFC';

const OPENERS = new Set(['(', '[', '{', '"', "'", CHIP_STAND_IN]);

type Word = {
  readonly trigger: string;
  readonly start: number;
  readonly end: number;
  readonly query: string;
};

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
    const previous = text[at - 1] ?? '';
    const bounded =
      offset + at === 0 ||
      (at > 0 && (/\s/.test(previous) || OPENERS.has(previous)));
    if (chars.has(char) && bounded)
      return {
        trigger: char,
        start: offset + at,
        end: selection.end,
        query: text.slice(at + 1),
      };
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
    one.end === two.end &&
    one.query === two.query);

const folded = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const narrowed = (items: ReadonlyArray<PromptItem>, query: string) => {
  const wanted = folded(query.trim());
  return items.filter((item) =>
    [item.label, ...(item.keywords ?? [])].some((word) =>
      folded(word).includes(wanted),
    ),
  );
};

type Section = {
  readonly group: string | undefined;
  readonly items: ReadonlyArray<PromptItem>;
};

const sectionsOf = (
  items: ReadonlyArray<PromptItem>,
): ReadonlyArray<Section> => {
  const groups = new Map<string | undefined, Array<PromptItem>>([
    [undefined, []],
  ]);
  for (const item of items) {
    const group = groups.get(item.group) ?? [];
    group.push(item);
    groups.set(item.group, group);
  }
  return [...groups]
    .filter(([, members]) => members.length > 0)
    .map(([group, members]) => ({ group, items: members }));
};

const LOAD_PAUSE = 150;

const useItems = (trigger: PromptTrigger | undefined, query: string) => {
  const [loaded, setLoaded] = useState<ReadonlyArray<PromptItem>>([]);
  const items = trigger?.items;
  const listed = useMemo(
    () => (typeof items === 'object' ? narrowed(items, query) : null),
    [items, query],
  );
  useEffect(() => {
    if (typeof items !== 'function') return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      items(query, stop.signal).then(
        (found) => {
          if (!stop.signal.aborted) setLoaded(found);
        },
        () => {},
      );
    }, LOAD_PAUSE);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [items, query]);
  return listed ?? loaded;
};

const GAP = 8;

const LEAST_ROOM = 160;

const shownTop = () => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const { top } = probe.getBoundingClientRect();
  probe.remove();
  return top + Math.max(0, window.visualViewport?.offsetTop ?? 0);
};

const useRoom = (box: HTMLElement | null, open: boolean) => {
  const [room, setRoom] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    if (!open || box === null) return;
    const measure = () => {
      const top = box.getBoundingClientRect().top - shownTop() - GAP * 2;
      setRoom({
        '--picker-room': `${Math.max(LEAST_ROOM, Math.round(top))}px`,
      } as CSSProperties);
    };
    measure();
    const resized =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    resized?.observe(box);
    const visual = window.visualViewport;
    window.addEventListener('resize', measure);
    visual?.addEventListener('resize', measure);
    visual?.addEventListener('scroll', measure);
    return () => {
      resized?.disconnect();
      window.removeEventListener('resize', measure);
      visual?.removeEventListener('resize', measure);
      visual?.removeEventListener('scroll', measure);
    };
  }, [box, open]);
  return room;
};

const isMac = () =>
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const stepOf = (event: KeyboardEvent): number | null => {
  const plain = !event.altKey && !event.metaKey && !event.shiftKey;
  if (event.key === 'ArrowDown' && plain && !event.ctrlKey) return 1;
  if (event.key === 'ArrowUp' && plain && !event.ctrlKey) return -1;
  if (plain && event.ctrlKey && isMac()) {
    if (event.key === 'n') return 1;
    if (event.key === 'p') return -1;
  }
  return null;
};

const pressed = (act: () => void) => ({
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
  onClick: act,
});

export function Picker({
  adapter,
  triggers,
  box,
}: {
  readonly adapter: TextEditorAdapter;
  readonly triggers: ReadonlyArray<PromptTrigger>;
  readonly box: HTMLElement | null;
}) {
  const id = useId();
  const byChar = useMemo(
    () => new Map(triggers.map((trigger) => [trigger.char, trigger])),
    [triggers],
  );
  const chars = useMemo(() => new Set(byChar.keys()), [byChar]);
  const [word, setWord] = useState<Word | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const dismissed = useRef<number | null>(null);
  const current = useRef<Word | null>(null);

  const trigger = word === null ? undefined : byChar.get(word.trigger);
  const items = useItems(trigger, word?.query ?? '');
  const sections = useMemo(() => sectionsOf(items), [items]);
  const ordered = useMemo(
    () => sections.flatMap((section) => section.items),
    [sections],
  );
  const open = word !== null && !minimized;
  const room = useRoom(box, open);
  const label = trigger?.label ?? '';
  const at = Math.min(highlight, Math.max(0, ordered.length - 1));

  const check = useCallback(() => {
    const found = wordAt(adapter, chars);
    if (found === null || found.start !== dismissed.current)
      dismissed.current = null;
    const next = dismissed.current === null ? found : null;
    const now = current.current;
    if (sameWord(now, next)) return;
    if (now?.start !== next?.start || now?.query !== next?.query)
      setHighlight(0);
    current.current = next;
    setWord(next);
  }, [adapter, chars]);

  const dismiss = useCallback(() => {
    dismissed.current = wordAt(adapter, chars)?.start ?? null;
    check();
  }, [adapter, chars, check]);

  const pick = useCallback(
    (item: PromptItem) => {
      const now = wordAt(adapter, chars);
      const picking = now === null ? undefined : byChar.get(now.trigger);
      if (now === null || picking === undefined) return;
      const words = `${picking.char}${item.label}`;
      const chip = picking.chip?.(item) ?? { label: words, text: words };
      adapter.replace(
        { start: now.start, end: now.end },
        {
          type: picking.kind,
          value: item.value,
          label: chip.label,
          data: { text: chip.text },
        },
      );
    },
    [adapter, byChar, chars],
  );

  const latest = useRef({ open, ordered, at, pick, dismiss });
  latest.current = { open, ordered, at, pick, dismiss };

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
      check();
    };
    const stop = adapter.subscribe((change) =>
      change.type === 'selection' ? moved() : check(),
    );
    const field = adapter.element;
    const form = field?.closest('form');
    const sent = () => setMinimized(false);
    const key = (event: KeyboardEvent) => {
      if (field == null || !(event.target instanceof Node)) return;
      if (!field.contains(event.target) || event.isComposing) return;
      const now = latest.current;
      if (event.key === 'Escape' && wordAt(adapter, chars) !== null) {
        if (!now.open) return now.dismiss();
        event.preventDefault();
        event.stopPropagation();
        return now.dismiss();
      }
      if (!now.open || now.ordered.length === 0) return;
      const step = stepOf(event);
      if (step !== null) {
        event.preventDefault();
        event.stopPropagation();
        const count = now.ordered.length;
        setHighlight((now.at + step + count) % count);
        return;
      }
      const plain =
        !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      if ((event.key === 'Enter' || event.key === 'Tab') && plain) {
        const item = now.ordered[now.at];
        if (item === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        now.pick(item);
      }
    };
    field?.addEventListener('focusin', moved);
    field?.addEventListener('focusout', later);
    document.addEventListener('keydown', key, true);
    form?.addEventListener('submit', sent);
    return () => {
      stop();
      field?.removeEventListener('focusin', moved);
      field?.removeEventListener('focusout', later);
      document.removeEventListener('keydown', key, true);
      form?.removeEventListener('submit', sent);
    };
  }, [adapter, chars, check]);

  const listId = `${id}-list`;
  const optionId = (index: number) => `${id}-option-${index}`;

  useEffect(() => {
    const field = adapter.element;
    if (field == null) return;
    field.setAttribute('aria-expanded', String(open));
    if (open) field.setAttribute('aria-controls', listId);
    else field.removeAttribute('aria-controls');
    if (open && ordered.length > 0)
      field.setAttribute('aria-activedescendant', optionId(at));
    else field.removeAttribute('aria-activedescendant');
  });

  useEffect(() => {
    if (!open) return;
    document
      .getElementById(optionId(at))
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [open, at]);

  if (word === null || trigger === undefined || box === null) return null;

  if (minimized)
    return createPortal(
      <button
        type="button"
        className={BAR_CLASS}
        data-prompt-picker=""
        aria-label={`Show ${label.toLowerCase()}`}
        aria-expanded={false}
        {...pressed(() => setMinimized(false))}
      >
        <Head label={label} count={items.length} available>
          <span className={BAR_CHEVRON_CLASS}>
            <ChevronUpIcon aria-hidden />
          </span>
        </Head>
      </button>,
      box,
    );

  let index = 0;
  return createPortal(
    <div className={PICKER_CLASS} style={room} data-prompt-picker="">
      <Head label={label} count={items.length}>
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
      <div id={listId} role="listbox" aria-label={label} className={LIST_CLASS}>
        {sections.map((section) => (
          <div
            key={section.group ?? ''}
            role="group"
            aria-label={section.group}
          >
            {section.group !== undefined && (
              <div className={GROUP_LABEL_CLASS} aria-hidden>
                {section.group}
              </div>
            )}
            {section.items.map((item) => {
              const mine = index++;
              return (
                <Row
                  key={item.value}
                  id={optionId(mine)}
                  item={item}
                  mark={trigger.char}
                  highlighted={mine === at}
                  onHover={() => setHighlight(mine)}
                  onPick={() => pick(item)}
                />
              );
            })}
          </div>
        ))}
      </div>
      {items.length === 0 && (
        <p className={EMPTY_CLASS}>No matching {label.toLowerCase()}</p>
      )}
      <p className={HIDDEN_CLASS} aria-live="polite">
        {items.length === 0
          ? `No matching ${label.toLowerCase()}`
          : `${items.length} ${label.toLowerCase()}`}
      </p>
    </div>,
    box,
  );
}

function Head({
  label,
  count,
  available = false,
  children,
}: {
  readonly label: string;
  readonly count: number;
  readonly available?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={HEAD_CLASS}>
      <span className={TITLE_CLASS}>{label}</span>
      <span className={COUNT_CLASS}>
        {available ? `${count} available` : count}
      </span>
      {children}
    </div>
  );
}

function Row({
  id,
  item,
  mark,
  highlighted,
  onHover,
  onPick,
}: {
  readonly id: string;
  readonly item: PromptItem;
  readonly mark: string;
  readonly highlighted: boolean;
  readonly onHover: () => void;
  readonly onPick: () => void;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={highlighted}
      data-highlighted={highlighted ? '' : undefined}
      className={CHOICE_CLASS}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse') onHover();
      }}
      {...pressed(onPick)}
    >
      <span className={CHOICE_NAME_CLASS}>
        <span className={CHOICE_MARK_CLASS}>{mark}</span>
        {item.label}
      </span>
      {item.description !== undefined && (
        <span className={CHOICE_DESCRIPTION_CLASS}>{item.description}</span>
      )}
    </div>
  );
}
