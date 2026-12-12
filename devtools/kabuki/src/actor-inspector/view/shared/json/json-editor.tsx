import { useEffect, useMemo, useState } from 'react';
import CodeMirror, { EditorView, Prec } from '@uiw/react-codemirror';
import { json } from '@codemirror/lang-json';
import { xcodeDark, xcodeLight } from '@uiw/codemirror-theme-xcode';
import {
  THEME_ATTRIBUTE,
  THEMES,
  cn,
  schemeOf,
} from '@kestack/web-platform/ui/foundations';
import type { Theme } from '@kestack/web-platform/ui/foundations';

export type JsonEditorProps = {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  minHeight?: string;
  maxHeight?: string;
};

const baseTheme = EditorView.theme({
  '&': { backgroundColor: 'transparent', fontSize: '13px' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none' },
  '.cm-content': { lineHeight: '1.7' },
  '.cm-line': { lineHeight: '1.7' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { overflow: 'auto' },
});

const isTheme = (name: string | null): name is Theme =>
  name !== null && (THEMES as ReadonlyArray<string>).includes(name);

function readDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  const theme = document.documentElement.getAttribute(THEME_ATTRIBUTE);
  if (isTheme(theme)) return schemeOf(theme) === 'dark';
  return getComputedStyle(document.documentElement).colorScheme === 'dark';
}

function useDarkMode(): boolean {
  const [dark, setDark] = useState(readDarkMode);

  useEffect(() => {
    const update = () => setDark(readDarkMode());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [THEME_ATTRIBUTE, 'style'],
    });
    update();
    return () => observer.disconnect();
  }, []);

  return dark;
}

export function JsonEditor({
  value,
  onChange,
  readOnly,
  placeholder,
  className,
  minHeight,
  maxHeight,
}: JsonEditorProps) {
  const dark = useDarkMode();
  const isReadOnly = readOnly ?? onChange == null;
  const extensions = useMemo(
    () => [json(), EditorView.lineWrapping, Prec.highest(baseTheme)],
    [],
  );
  const fill = minHeight == null && maxHeight == null;

  return (
    <CodeMirror
      value={value}
      {...(onChange === undefined ? {} : { onChange })}
      readOnly={isReadOnly}
      editable={!isReadOnly}
      theme={dark ? xcodeDark : xcodeLight}
      {...(placeholder === undefined ? {} : { placeholder })}
      extensions={extensions}
      {...(fill ? { height: '100%' } : {})}
      {...(minHeight === undefined ? {} : { minHeight })}
      {...(maxHeight === undefined ? {} : { maxHeight })}
      basicSetup={{
        lineNumbers: false,
        foldGutter: false,
        highlightActiveLine: !isReadOnly,
        highlightActiveLineGutter: false,
      }}
      className={cn(
        'border-border overflow-hidden rounded-md border bg-transparent',
        className,
      )}
    />
  );
}
