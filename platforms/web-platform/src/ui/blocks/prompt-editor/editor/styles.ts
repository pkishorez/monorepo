import { EditorView } from '@codemirror/view';

/*
 * How the editor draws: as the Composer's plain textarea does, so the one
 * stands in for the other with nothing moving. It takes its type and
 * color from where it sits, its padding from the variables its host sets
 * (`--prompt-x`, `--prompt-y`, which follow the pointer), grows with what
 * is written to 12rem and then scrolls. Every color is a token's
 * variable, so a theme needs nothing more.
 */

/** A chip in the text: a wash a step stronger than a row's, the line's height kept. */
export const CHIP_CLASS =
  'rounded-md bg-foreground/8 px-1 py-px font-medium box-decoration-clone';

/** CodeMirror's own parts, as the textarea draws. */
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
