import { invertedEffects, isolateHistory } from '@codemirror/commands';
import { StateEffect, StateField } from '@codemirror/state';
import type { EditorState } from '@codemirror/state';
import { Decoration, EditorView, WidgetType } from '@codemirror/view';
import type { DecorationSet } from '@codemirror/view';
import { CHIP_CLASS } from './styles.ts';

/** A chip: what was picked, of what kind, and the text it stands for. */
export type PromptChip = {
  /** The kind, as its trigger names it: `skill`. */
  readonly kind: string;
  /** The picked item's value. */
  readonly value: string;
  /** What the chip shows. */
  readonly label: string;
  /** What it puts in the text, and is sent as. */
  readonly text: string;
};

class Chip extends WidgetType {
  constructor(readonly chip: PromptChip) {
    super();
  }
  override eq(other: Chip): boolean {
    return (
      other.chip.kind === this.chip.kind &&
      other.chip.value === this.chip.value &&
      other.chip.label === this.chip.label
    );
  }
  toDOM(): HTMLElement {
    const node = document.createElement('span');
    node.className = CHIP_CLASS;
    node.textContent = this.chip.label;
    return node;
  }
}

type Placed = { readonly from: number; readonly chip: PromptChip };

const map = (placed: Placed, changes: { mapPos: (at: number) => number }) => ({
  ...placed,
  from: changes.mapPos(placed.from),
});

const added = StateEffect.define<Placed>({ map });
const removed = StateEffect.define<Placed>({ map });

const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (chips, transaction) => {
    let next = chips.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(removed)) {
        const at = effect.value.from;
        next = next.update({ filter: (from) => from !== at });
      }
      if (effect.is(added)) {
        const { from, chip } = effect.value;
        next = next.update({
          add: [
            Decoration.replace({ widget: new Chip(chip) }).range(
              from,
              from + chip.text.length,
            ),
          ],
          sort: true,
        });
      }
    }
    if (!transaction.docChanged) return next;
    const doc = transaction.state.doc;
    return next.update({
      filter: (from, to, mark) =>
        doc.sliceString(from, to) === chipOf(mark).text,
    });
  },
  provide: (chips) => [
    EditorView.decorations.from(chips),
    EditorView.atomicRanges.of((view) => view.state.field(chips)),
    invertedEffects.of((transaction) =>
      transaction.effects.flatMap((effect) =>
        effect.is(added)
          ? [removed.of(effect.value)]
          : effect.is(removed)
            ? [added.of(effect.value)]
            : [],
      ),
    ),
  ],
});

const chipOf = (mark: Decoration) => (mark.spec.widget as Chip).chip;

export const chips = field;

export const chipsIn = (
  state: EditorState,
): ReadonlyArray<
  PromptChip & { readonly from: number; readonly to: number }
> => {
  const all: Array<PromptChip & { from: number; to: number }> = [];
  state.field(field).between(0, state.doc.length, (from, to, mark) => {
    all.push({ ...chipOf(mark), from, to });
  });
  return all;
};

const CHIP_STAND_IN = '\uFFFC';

export const maskedText = (state: EditorState, from: number, to: number) => {
  const text = state.sliceDoc(from, to).split('');
  state.field(field).between(from, to, (start, end) => {
    for (let at = Math.max(start, from); at < Math.min(end, to); at++)
      text[at - from] = CHIP_STAND_IN;
  });
  return text.join('');
};

export function putChip(
  view: EditorView,
  from: number,
  to: number,
  chip: PromptChip,
) {
  const spaced = view.state.sliceDoc(to, to + 1) === ' ';
  const insert = spaced ? chip.text : `${chip.text} `;
  const end = from + insert.length;
  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: spaced ? end + 1 : end },
    effects: [
      added.of({ from, chip }),
      EditorView.scrollIntoView(end, { y: 'nearest' }),
    ],
    annotations: isolateHistory.of('full'),
  });
}

export function dropChips(
  view: EditorView,
  keep: (chip: PromptChip) => boolean,
) {
  const changes = chipsIn(view.state)
    .filter((chip) => !keep(chip))
    .map(({ from, to }) => {
      const spaced = view.state.sliceDoc(to, to + 1) === ' ';
      return { from, to: spaced ? to + 1 : to };
    });
  if (changes.length > 0) view.dispatch({ changes });
}
