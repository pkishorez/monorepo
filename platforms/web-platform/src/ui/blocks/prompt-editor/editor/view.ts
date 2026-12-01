import {
  defaultKeymap,
  history,
  historyKeymap,
  insertNewline,
} from '@codemirror/commands';
import { Compartment, EditorState, Prec, Transaction } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import type { TextEditorAdapter } from '@ui-sdk/react/trigger-menu';
import { formOf, pickerAdapter } from './adapter.ts';
import { chips, chipsIn, dropChips } from './chips.ts';
import type { PromptChip } from './chips.ts';
import { THEME } from './styles.ts';

/*
 * The editor: CodeMirror holding plain text, wrapped, with its history.
 * Enter sends under a mouse and Shift+Enter starts a line; on a touch
 * screen Enter starts a line and the Send button sends; Cmd or Ctrl+Enter
 * always sends, as the Composer's textarea does. Sending is the form's
 * submit. Files pasted or dropped on it are handed on; text goes in as
 * CodeMirror puts it. Only the part of a long text in view is drawn, so
 * typing stays quick however long it grows.
 */

/** What the editor says and whether it can be written in; changed in place. */
export type Settings = {
  readonly label: string;
  readonly placeholder: string;
  readonly disabled: boolean;
};

/** What the editor tells its owner, read when it happens, so it may change. */
export type Hooks = {
  /** The text changed. */
  readonly changed: (view: EditorView) => void;
  /** Files were pasted or dropped on it; null takes none. */
  readonly files: () => ((files: ReadonlyArray<File>) => void) | null;
};

/** What the editor's owner can do with it. */
export type Editor = {
  readonly view: EditorView;
  /** The picker's way in. */
  readonly adapter: TextEditorAdapter;
  readonly configure: (settings: Settings) => void;
  /** The text, chips as their text. */
  readonly text: () => string;
  /** Puts `text` in at the caret, over what is selected, as a paste does. */
  readonly insert: (text: string) => void;
  /** Empties it, as once sent: no step of the history. */
  readonly clear: () => void;
  readonly chips: () => ReadonlyArray<PromptChip>;
  /** Takes out, with their text, the chips `keep` says no to. */
  readonly dropChips: (keep: (chip: PromptChip) => boolean) => void;
};

const COARSE = '(pointer: coarse)';

const coarse = () =>
  typeof matchMedia !== 'undefined' && matchMedia(COARSE).matches;

/** Sends the form the editor is in; false when there is none. */
const send = (view: EditorView) => {
  const form = formOf(view);
  if (form === null || view.composing) return false;
  form.requestSubmit();
  return true;
};

const keys = Prec.high(
  keymap.of([
    // Cmd or Ctrl, as the Composer's textarea takes either.
    { key: 'Meta-Enter', run: send },
    { key: 'Ctrl-Enter', run: send },
    {
      key: 'Enter',
      run: (view) => (!coarse() && send(view)) || insertNewline(view),
      shift: insertNewline,
    },
  ]),
);

const filesOf = (data: DataTransfer | null) => [...(data?.files ?? [])];

/**
 * Files pasted or dropped on it go to `hooks.files`. Dropped files it
 * does not take are let go of, never read in as text; a paste of files
 * it does not take falls back to the text pasted with them, if any.
 */
const transfers = (hooks: Hooks) => {
  const take = (data: DataTransfer | null) => {
    const files = filesOf(data);
    const to = hooks.files();
    if (files.length === 0) return false;
    to?.(files);
    return to !== null;
  };
  return EditorView.domEventHandlers({
    paste: (event) => take(event.clipboardData),
    drop: (event) =>
      take(event.dataTransfer) || filesOf(event.dataTransfer).length > 0,
  });
};

const settingsOf = (settings: Settings): Extension => [
  EditorView.contentAttributes.of({
    'aria-label': settings.label,
    'aria-multiline': 'true',
    enterkeyhint: coarse() ? 'enter' : 'send',
  }),
  placeholder(settings.placeholder),
  EditorView.editable.of(!settings.disabled),
  EditorState.readOnly.of(settings.disabled),
];

/** Makes the editor in `parent`, holding `text` with `selection`. */
export function createEditor({
  parent,
  text,
  selection,
  settings,
  hooks,
}: {
  readonly parent: HTMLElement;
  readonly text: string;
  readonly selection: { readonly anchor: number; readonly head: number };
  readonly settings: Settings;
  readonly hooks: Hooks;
}): Editor {
  const settingsSlot = new Compartment();
  const picker = pickerAdapter();
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: text,
      selection: {
        anchor: Math.min(selection.anchor, text.length),
        head: Math.min(selection.head, text.length),
      },
      extensions: [
        history(),
        keys,
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.lineWrapping,
        THEME,
        chips,
        transfers(hooks),
        picker.extension,
        settingsSlot.of(settingsOf(settings)),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) hooks.changed(update.view);
        }),
      ],
    }),
  });
  return {
    view,
    adapter: picker.adapterFor(view),
    configure: (next) =>
      view.dispatch({ effects: settingsSlot.reconfigure(settingsOf(next)) }),
    text: () => view.state.doc.toString(),
    insert: (text) => {
      const { from, to } = view.state.selection.main;
      view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
        scrollIntoView: true,
        userEvent: 'input.paste',
      });
    },
    clear: () =>
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length },
        annotations: Transaction.addToHistory.of(false),
      }),
    chips: () =>
      chipsIn(view.state).map(({ kind, value, label, text }) => ({
        kind,
        value,
        label,
        text,
      })),
    dropChips: (keep) => dropChips(view, keep),
  };
}
