import { useEffect, useRef, useState } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  EDITOR_CLASS,
  EDITOR_FRAME_CLASS,
  ROOT_CLASS,
  STAND_IN_CLASS,
  TOOLBAR_CLASS,
} from './styles.ts';

/*
 * Where Markdown is written, as formatted text: bold, italic, headings,
 * lists, quotes, links and code, typed as Markdown or set from a quiet
 * toolbar. Its value is Markdown in and Markdown out, and it draws its
 * words as Markdown does, so what is written looks as it will read. A
 * single newline stays a line break, as Markdown with `breaks` draws it.
 *
 * The editor, TipTap, is fetched once the page is up, so a page that
 * only shows Markdown never loads it: until then a plain textarea stands
 * in, holding the same Markdown, and focus carries over.
 */

export type MarkdownEditorProps = {
  /** The Markdown. */
  readonly value: string;
  /** Its Markdown changed. */
  readonly onChange: (markdown: string) => void;
  /** What a screen reader calls it. */
  readonly label: string;
  readonly placeholder?: string;
  /**
   * Takes focus when it is drawn, under a mouse only: on a touch screen
   * focus would open the keyboard over a page not yet read.
   */
  readonly autoFocus?: boolean;
  readonly disabled?: boolean;
  /** For placing it, and setting the family its words are in. Added last. */
  readonly className?: string;
};

type Module = typeof import('./editor/rich-editor.tsx');

let loaded: Module | null = null;
let loading: Promise<Module> | null = null;

/** TipTap, fetched once for every editor on the page. */
const load = () =>
  (loading ??= import('./editor/rich-editor.tsx').then((module) => {
    loaded = module;
    return module;
  }));

/** Whether the main pointer is a finger, where focus opens the keyboard. */
const touch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export function MarkdownEditor({
  value,
  onChange,
  label,
  placeholder = '',
  autoFocus = false,
  disabled = false,
  className,
}: MarkdownEditorProps) {
  const [module, setModule] = useState(loaded);
  const [focused, setFocused] = useState(false);
  const [askedFocus] = useState(() => autoFocus && !touch());
  const standIn = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (module !== null) return;
    let live = true;
    void load().then((next) => {
      if (!live) return;
      setFocused(
        standIn.current !== null && document.activeElement === standIn.current,
      );
      setModule(next);
    });
    return () => {
      live = false;
    };
  }, [module]);

  if (module !== null)
    return (
      <module.RichEditor
        value={value}
        onChange={onChange}
        label={label}
        placeholder={placeholder}
        disabled={disabled}
        focused={focused || askedFocus}
        className={className}
      />
    );
  return (
    <div className={EDITOR_FRAME_CLASS}>
      <div aria-hidden className={TOOLBAR_CLASS} />
      <textarea
        ref={standIn}
        aria-label={label}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={askedFocus}
        className={cn(ROOT_CLASS, EDITOR_CLASS, STAND_IN_CLASS, className)}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
