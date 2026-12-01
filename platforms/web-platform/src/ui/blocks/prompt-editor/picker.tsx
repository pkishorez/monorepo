import {
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
} from '@ui-sdk/react/trigger-menu';
import type {
  TextEditorAdapter,
  TriggerDefinition,
  TriggerMenuData,
  TriggerMenuDataItem,
} from '@ui-sdk/react/trigger-menu';
import { useMemo } from 'react';
import {
  CHOICE_CLASS,
  CHOICE_DESCRIPTION_CLASS,
  HIDDEN_CLASS,
  PICKER_CLASS,
} from './styles.ts';

/*
 * The picker at the caret. Typing a trigger's character at the start of
 * a word opens it there with the trigger's items; typing on narrows
 * them; ↑ and ↓ move, Enter or Tab picks, Escape closes, a tap or a click
 * picks. What is picked goes in as a chip. UI SDK's Trigger Menu does all
 * of it, through the editor's adapter; this says what each trigger lists
 * and draws the list.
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
};

/** A character that opens a picker of items, and how a picked one shows. */
export type PromptTrigger = {
  /** The character typed at the start of a word: `/`. */
  readonly char: string;
  /** What its chips are, as `chips()` reports them: `skill`. */
  readonly kind: string;
  /** What the list is called, for a screen reader: "Skills". */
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

const choicesOf = (items: ReadonlyArray<PromptItem>): TriggerMenuData =>
  items.map((item): Choice => ({
    value: item.value,
    label: item.label,
    keywords: [...(item.keywords ?? [])],
    item,
  }));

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

/** The picker over `adapter`'s editor, for `triggers`. */
export function Picker({
  adapter,
  triggers,
}: {
  readonly adapter: TextEditorAdapter;
  readonly triggers: ReadonlyArray<PromptTrigger>;
}) {
  const definitions = useMemo(() => triggers.map(definitionOf), [triggers]);
  const labels = useMemo(
    () => new Map(triggers.map((trigger) => [trigger.char, trigger.label])),
    [triggers],
  );
  return (
    <TriggerMenu editor={adapter} triggers={definitions} loop>
      <TriggerMenuStatus className={HIDDEN_CLASS} />
      <TriggerMenuContent className={PICKER_CLASS}>
        <TriggerMenuList
          render={(props, state) => (
            <div
              {...props}
              aria-label={labels.get(state.trigger ?? '') ?? undefined}
            />
          )}
        >
          {(state) =>
            (state.items as unknown as ReadonlyArray<Choice>).map(
              ({ item }) => (
                <TriggerMenuItem
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  className={CHOICE_CLASS}
                >
                  <span>{item.label}</span>
                  {item.description !== undefined && (
                    <span className={CHOICE_DESCRIPTION_CLASS}>
                      {item.description}
                    </span>
                  )}
                </TriggerMenuItem>
              ),
            )
          }
        </TriggerMenuList>
      </TriggerMenuContent>
    </TriggerMenu>
  );
}
