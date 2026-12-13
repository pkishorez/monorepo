import { EditorView } from '@codemirror/view';

export const CHIP_CLASS =
  'rounded-inset bg-foreground/8 px-1 py-px font-medium box-decoration-clone';

export const THEME = EditorView.theme({
  '&': {
    color: 'inherit',
    backgroundColor: 'transparent',
    maxHeight: '12rem',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'inherit',
    lineHeight: 'inherit',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  '.cm-content': {
    minHeight: 'var(--spacing-control)',
    padding: 'var(--prompt-y) 0',
    caretColor: 'var(--foreground)',
  },
  '.cm-line': { padding: '0 var(--prompt-x)' },
  '.cm-placeholder': { color: 'var(--muted-foreground)' },
});
