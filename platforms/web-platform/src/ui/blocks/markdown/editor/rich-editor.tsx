import { EditorContent, useEditor } from '@tiptap/react';
import { useEffect, useRef } from 'react';
import { cn } from '../../../foundations/index.ts';
import { EDITOR_CLASS, EDITOR_FRAME_CLASS, ROOT_CLASS } from '../styles.ts';
import { extensionsFor, markdownOf } from './extensions.ts';
import { Toolbar } from './toolbar.tsx';

/*
 * TipTap, holding Markdown: it starts from `value`, and every change
 * calls `onChange` with the Markdown it now holds. A `value` from outside
 * that is not the last one it gave is loaded in its place, as when the
 * owner resets it. Its words are drawn as Markdown draws them.
 */

export type RichEditorProps = {
  readonly value: string;
  readonly onChange: (markdown: string) => void;
  readonly label: string;
  readonly placeholder: string;
  readonly disabled: boolean;
  /** Takes focus as it is made, with the caret at the end. */
  readonly focused: boolean;
  readonly className: string | undefined;
};

export function RichEditor({
  value,
  onChange,
  label,
  placeholder,
  disabled,
  focused,
  className,
}: RichEditorProps) {
  const given = useRef(value);
  const latest = useRef(onChange);
  latest.current = onChange;
  const editor = useEditor({
    extensions: extensionsFor(placeholder),
    content: value,
    contentType: 'markdown',
    editable: !disabled,
    autofocus: focused ? 'end' : false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        class: cn(ROOT_CLASS, EDITOR_CLASS, className),
      },
    },
    onUpdate: ({ editor: changed }) => {
      const markdown = markdownOf(changed);
      given.current = markdown;
      latest.current(markdown);
    },
  });

  useEffect(() => {
    if (value === given.current) return;
    given.current = value;
    editor.commands.setContent(value, {
      contentType: 'markdown',
      emitUpdate: false,
    });
  }, [editor, value]);

  useEffect(() => {
    editor.setEditable(!disabled, false);
  }, [editor, disabled]);

  return (
    <div className={EDITOR_FRAME_CLASS}>
      <Toolbar editor={editor} label={label} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}
