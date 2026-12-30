import { Schema } from 'effect';

/** A browser DevTools opens: Chrome on a computer, or Safari on an iPhone. */
export const BrowserKind = Schema.Literals(['Chrome', 'Safari']);

export type BrowserKind = typeof BrowserKind.Type;
