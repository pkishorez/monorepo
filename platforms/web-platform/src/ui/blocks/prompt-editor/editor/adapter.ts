import { isolateHistory } from '@codemirror/commands';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type {
  EditorChange,
  TextEditorAdapter,
} from '@ui-sdk/react/trigger-menu';
import { maskedText, putChip } from './chips.ts';

/*
 * How the picker reads and writes the editor: the text before the caret,
 * where the caret is, what changed, and a chip put in over a word, in UI
 * SDK's adapter shape, written here for CodeMirror. Offsets are the
 * document's own; a chip reads as U+FFFC, so a trigger never matches
 * inside one. What a person types, pastes or deletes is marked theirs
 * (`user`).
 */

/** The form the editor sits in, if any. */
export const formOf = (view: EditorView) => view.dom.closest('form');

/** The adapter for one editor, and the extension that tells it what happens there. */
export function pickerAdapter(): {
  readonly extension: Extension;
  readonly adapterFor: (view: EditorView) => TextEditorAdapter;
} {
  const listeners = new Set<(change: EditorChange) => void>();
  const tell = (change: EditorChange) => {
    for (const listener of listeners) listener(change);
  };

  const extension = [
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) {
        if (update.selectionSet) tell({ type: 'selection' });
        return;
      }
      for (const transaction of update.transactions) {
        const user =
          transaction.isUserEvent('input') || transaction.isUserEvent('delete');
        transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) =>
          tell({
            type: 'input',
            inserted: inserted.toString(),
            range: { start: fromA, end: toA },
            user,
          }),
        );
      }
    }),
    EditorView.domEventHandlers({
      compositionstart: () => {
        tell({ type: 'compositionstart' });
        return false;
      },
      compositionend: () => {
        tell({ type: 'compositionend' });
        return false;
      },
    }),
  ];

  const adapterFor = (view: EditorView): TextEditorAdapter => ({
    get element() {
      return view.contentDOM;
    },
    textBefore: (length) => {
      const caret = view.state.selection.main.head;
      const offset = Math.max(0, caret - length);
      return { text: maskedText(view.state, offset, caret), offset };
    },
    selection: () => {
      if (!view.hasFocus) return null;
      const { from, to } = view.state.selection.main;
      return { start: from, end: to };
    },
    rectAt: (offset) => {
      const at = view.coordsAtPos(Math.min(offset, view.state.doc.length));
      if (at === null) return null;
      return {
        x: at.left,
        y: at.top,
        width: Math.max(0, at.right - at.left),
        height: at.bottom - at.top,
      };
    },
    replace: (range, content) => {
      if (typeof content !== 'string') {
        const text = content.data?.['text'];
        putChip(view, range.start, range.end, {
          kind: content.type,
          value: content.value,
          label: content.label,
          text: typeof text === 'string' ? text : content.label,
        });
        return;
      }
      view.dispatch({
        changes: { from: range.start, to: range.end, insert: content },
        selection: { anchor: range.start + content.length },
        scrollIntoView: true,
        annotations: isolateHistory.of('full'),
      });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    composing: () => view.composing,
    tokens: true,
    submit: () => formOf(view)?.requestSubmit(),
  });

  return { extension, adapterFor };
}
