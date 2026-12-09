import { createContext } from 'react';

/*
 * What a Page tells the Header inside it: whether something has scrolled
 * under it, and where a `bar` Dock moves to from `md`. Neither block
 * imports the other; both read these.
 */

/** Whether something has scrolled under the header, from a `Page` around it. */
export const UnderContext = createContext<boolean | null>(null);

/** Where a `Page` around the header takes the element its `bar` Dock moves to. */
export const DockSlotContext = createContext<
  ((slot: HTMLDivElement | null) => void) | null
>(null);
