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
import { sendForm } from '../../chat/index.ts';
import { formOf, pickerAdapter } from './adapter.ts';
import { chips, chipsIn, dropChips } from './chips.ts';
import type { PromptChip } from './chips.ts';
import { THEME } from './styles.ts';

export type Settings = {
  readonly label: string;
  readonly placeholder: string;
  readonly disabled: boolean;
};

export type Hooks = {
  readonly changed: (view: EditorView) => void;
  readonly files: () => ((files: ReadonlyArray<File>) => void) | null;
};

export type Editor = {
  readonly view: EditorView;
  readonly adapter: TextEditorAdapter;
  readonly configure: (settings: Settings) => void;
  readonly text: () => string;
  readonly insert: (text: string) => void;
  readonly clear: () => void;
  readonly chips: () => ReadonlyArray<PromptChip>;
  readonly dropChips: (keep: (chip: PromptChip) => boolean) => void;
};

const COARSE = '(pointer: coarse)';

const coarse = () =>
  typeof matchMedia !== 'undefined' && matchMedia(COARSE).matches;

const send = (view: EditorView) => {
  const form = formOf(view);
  if (form === null || view.composing) return false;
  sendForm(form);
  return true;
};

const keys = Prec.high(
  keymap.of([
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
