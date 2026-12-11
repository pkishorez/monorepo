import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Ref } from 'react';
import { ComposerTextarea } from '../chat/index.ts';
import type { Editor, PromptChip } from './editor/index.ts';
import { Picker } from './picker.tsx';
import type { PromptTrigger } from './picker.tsx';
import { useTransfers } from './files.tsx';
import { HOST_CLASS } from './styles.ts';

/*
 * Where a prompt is written, for the Composer's editor slot: CodeMirror
 * holding plain text, so a long draft types as quickly as a short one.
 * A trigger's character typed at the start of a word opens a picker
 * above the Composer's box, and what is picked goes in as a chip; files pasted, dropped
 * or attached are handed to `onFiles`. It knows nothing of what the
 * triggers offer or what is done with the files.
 *
 * CodeMirror is fetched once the page is up: until then the Composer's
 * plain textarea stands in, drawn the same, and what is typed in it,
 * where the caret is and whether it has focus carry over. It is a form
 * field: the form's data holds its text under `name`, and a reset of the
 * form empties it.
 */

/** What its owner can do with it. */
export type PromptEditorHandle = {
  readonly focus: () => void;
  /** The text, chips as their text. */
  readonly text: () => string;
  /** Puts `text` in at the caret, over what is selected. */
  readonly insert: (text: string) => void;
  /** Empties it, as once sent. */
  readonly clear: () => void;
  /** The chips in it, in order. */
  readonly chips: () => ReadonlyArray<PromptChip>;
  /** Takes out, with their text, the chips `keep` says no to. */
  readonly dropChips: (keep: (chip: PromptChip) => boolean) => void;
};

export type PromptEditorProps = {
  /** What its text is sent as in the form's data. */
  readonly name?: string;
  /** What a screen reader calls it. */
  readonly label: string;
  readonly placeholder?: string;
  /** What it holds at first. */
  readonly defaultValue?: string;
  /**
   * The characters that open a picker, and what each offers. Keep the
   * same list between draws.
   */
  readonly triggers?: ReadonlyArray<PromptTrigger>;
  /** Files pasted, dropped or attached: the caller keeps them, or not. */
  readonly onFiles?: (files: ReadonlyArray<File>) => void;
  /** A paste or a drop anywhere on the page comes here, but into another field. */
  readonly wholePage?: boolean;
  /** Its text changed. */
  readonly onChange?: (text: string) => void;
  readonly disabled?: boolean;
  /**
   * Takes focus when it is drawn, under a mouse only: on a touch screen
   * focus would open the keyboard over a page not yet read.
   */
  readonly autoFocus?: boolean;
  readonly ref?: Ref<PromptEditorHandle>;
};

const fetchEditor = () => import('./editor/index.ts');

type Module = Awaited<ReturnType<typeof fetchEditor>>;

let loaded: Module | null = null;
let loading: Promise<Module> | null = null;

/** CodeMirror, fetched once for every editor on the page. */
const load = () =>
  (loading ??= fetchEditor().then((module) => {
    loaded = module;
    return module;
  }));

/** Where an editor's text and caret were, and whether it had focus. */
type Carried = {
  readonly text: string;
  readonly anchor: number;
  readonly head: number;
  readonly focused: boolean;
};

const NO_TRIGGERS: ReadonlyArray<PromptTrigger> = [];

/** Whether the main pointer is a finger, where focus opens the keyboard. */
const touch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** The box the editor sits in, in a Composer: its picker shows above it. */
const BOX = '[data-composer-box]';

/** A prompt editor: plain text, triggers that put chips in, and files handed on. */
export function PromptEditor({
  name = 'prompt',
  label,
  placeholder = '',
  defaultValue = '',
  triggers = NO_TRIGGERS,
  onFiles,
  wholePage = false,
  onChange,
  disabled = false,
  autoFocus: askedFocus = false,
  ref,
}: PromptEditorProps) {
  const [autoFocus] = useState(() => askedFocus && !touch());
  const [module, setModule] = useState(loaded);
  const [editor, setEditor] = useState<Editor | null>(null);
  const host = useRef<HTMLDivElement | null>(null);
  const parent = useRef<HTMLDivElement | null>(null);
  const hidden = useRef<HTMLInputElement | null>(null);
  // The textarea that stands in, kept once it is gone, to carry it over.
  const standIn = useRef<HTMLTextAreaElement | null>(null);
  // What the next editor starts from, when one was there before it.
  const carried = useRef<Carried | null>(null);
  const latest = useRef({ onChange, onFiles, label, placeholder, disabled });
  latest.current = { onChange, onFiles, label, placeholder, disabled };

  useEffect(() => {
    if (module !== null) return;
    let live = true;
    void load().then((next) => {
      if (!live) return;
      const field = standIn.current;
      if (field !== null)
        carried.current = {
          text: field.value,
          anchor: field.selectionStart,
          head: field.selectionEnd,
          focused: document.activeElement === field,
        };
      setModule(next);
    });
    return () => {
      live = false;
    };
  }, [module]);

  useLayoutEffect(() => {
    if (module === null || parent.current === null) return;
    const start = carried.current ?? {
      text: defaultValue,
      anchor: defaultValue.length,
      head: defaultValue.length,
      focused: autoFocus,
    };
    const made = module.createEditor({
      parent: parent.current,
      text: start.text,
      selection: start,
      settings: latest.current,
      hooks: {
        changed: (view) => latest.current.onChange?.(view.state.doc.toString()),
        files: () => latest.current.onFiles ?? null,
      },
    });
    if (start.focused) made.view.focus();
    setEditor(made);
    return () => {
      const { anchor, head } = made.view.state.selection.main;
      carried.current = {
        text: made.text(),
        anchor,
        head,
        focused: made.view.hasFocus,
      };
      made.view.destroy();
      setEditor(null);
    };
    // Made once CodeMirror is here; what changes after is set in place.
  }, [module]);

  useEffect(() => {
    editor?.configure({ label, placeholder, disabled });
  }, [editor, label, placeholder, disabled]);

  // Its text is the form's, under `name`: a hidden field given the text
  // as the form is sent or its data read, never on each key, so a long
  // draft costs nothing to type in. A reset empties it.
  useEffect(() => {
    const form = host.current?.closest('form');
    const field = hidden.current;
    if (editor === null || form == null || field === null) return;
    const sync = () => {
      field.value = editor.text();
    };
    const data = (event: FormDataEvent) => {
      sync();
      event.formData.set(name, field.value);
    };
    const reset = () => editor.clear();
    form.addEventListener('submit', sync, true);
    form.addEventListener('formdata', data);
    form.addEventListener('reset', reset);
    return () => {
      form.removeEventListener('submit', sync, true);
      form.removeEventListener('formdata', data);
      form.removeEventListener('reset', reset);
    };
  }, [editor, name]);

  const put = useCallback(
    (text: string) => {
      if (editor !== null) {
        editor.insert(text);
        editor.view.focus();
        return;
      }
      const field = standIn.current;
      if (field === null) return;
      field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
      field.focus();
    },
    [editor],
  );

  const dropping = useTransfers({
    host,
    wholePage: wholePage && !disabled,
    files: () =>
      latest.current.disabled ? null : (latest.current.onFiles ?? null),
    text: put,
  });

  useImperativeHandle(
    ref,
    (): PromptEditorHandle =>
      editor === null
        ? {
            focus: () => standIn.current?.focus(),
            text: () => standIn.current?.value ?? defaultValue,
            insert: put,
            clear: () => {
              if (standIn.current !== null) standIn.current.value = '';
            },
            chips: () => [],
            dropChips: () => {},
          }
        : {
            focus: () => editor.view.focus(),
            text: editor.text,
            insert: editor.insert,
            clear: editor.clear,
            chips: editor.chips,
            dropChips: editor.dropChips,
          },
    [editor, put, defaultValue],
  );

  return (
    <div
      ref={host}
      className={HOST_CLASS}
      data-dropping={dropping ? '' : undefined}
    >
      {module === null ? (
        <ComposerTextarea
          ref={standIn}
          name={name}
          aria-label={label}
          placeholder={placeholder}
          defaultValue={defaultValue}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(event) => onChange?.(event.currentTarget.value)}
        />
      ) : (
        <>
          <div ref={parent} />
          <input ref={hidden} type="hidden" name={name} />
        </>
      )}
      {editor !== null && triggers.length > 0 && (
        <Picker
          adapter={editor.adapter}
          triggers={triggers}
          box={host.current?.closest<HTMLElement>(BOX) ?? host.current}
        />
      )}
    </div>
  );
}
