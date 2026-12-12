export const WINDOW = 'window';
export const ID = 'data-scroll-restoration-id';

export interface Position {
  readonly scrollX: number;
  readonly scrollY: number;
  /**
   * Where a list that puts itself back says it was, in its own terms, as the
   * item at its top: anything JSON holds.
   */
  readonly anchor?: unknown;
}

export type Positions = Record<string, Record<string, Position>>;

export const selectorOf = (element: Element): string => {
  const id = element.getAttribute(ID);
  if (id) return `[${ID}="${id}"]`;
  let selector = '';
  let at: Element = element;
  let parent: ParentNode | null;
  while ((parent = at.parentNode)) {
    let index = 1;
    let sibling: Element | null = at;
    while ((sibling = sibling.previousElementSibling)) index++;
    const part = `${at.localName}:nth-child(${index})`;
    selector = selector ? `${part} > ${selector}` : part;
    if (!(parent instanceof Element)) break;
    at = parent;
  }
  return selector;
};

export const elementOf = (
  selector: string | (() => Element | null | undefined),
): Element | undefined => {
  try {
    return (
      (typeof selector === 'function'
        ? selector()
        : document.querySelector(selector)) ?? undefined
    );
  } catch {
    return undefined;
  }
};
