/** What a check of a Locator asks of the screen. */
export type Is = 'there' | 'absent' | 'disabled' | 'text' | 'value';

/** One thing a Step's `see` asks of the screen, as a Locator's checks make it. */
export interface Check {
  readonly _tag: 'Check';
  readonly locator: Locator;
  readonly is: Is;
  /** The text or value it must have, for `hasText` and `hasValue`. */
  readonly expected?: string;
}

/**
 * Where something is on the screen, as a person finds it: by its role and name, its label, or its text.
 *
 * The first one in the page's order is the one. In a Step's `see` it means
 * it is there; its checks ask more of it.
 */
export interface Locator {
  readonly _tag: 'Locator';
  readonly by: 'role' | 'label' | 'text';
  /** The role, the label or the text it is found by. */
  readonly value: string;
  /** The accessible name a role is found with; any name when absent. */
  readonly name?: string;
  /** It is there, and disabled. */
  disabled(): Check;
  /** It is not there. */
  absent(): Check;
  /** It is there, and its text is `text`, its spaces made single. */
  hasText(text: string): Check;
  /** It is there, a field, and its value is `value`. */
  hasValue(value: string): Check;
}

/** What a Step's `see` lists: a Locator, there, or one of its checks. */
export type Seen = Locator | Check;

const made = (by: Locator['by'], value: string, name?: string): Locator => {
  const check = (is: Is, expected?: string): Check =>
    expected === undefined
      ? { _tag: 'Check', locator, is }
      : { _tag: 'Check', locator, is, expected };
  const locator: Locator = {
    _tag: 'Locator',
    by,
    value,
    ...(name === undefined ? {} : { name }),
    disabled: () => check('disabled'),
    absent: () => check('absent'),
    hasText: (text) => check('text', text),
    hasValue: (expected) => check('value', expected),
  };
  return locator;
};

const clean = (text: string | null | undefined) =>
  (text ?? '').replace(/\s+/g, ' ').trim();

const TEXTBOX = new Set(['text', 'email', 'search', 'tel', 'url']);
const BUTTON = new Set(['button', 'submit', 'reset']);

const roleOf = (element: Element): string | undefined => {
  const given = element.getAttribute('role');
  if (given) return given.trim().split(/\s+/)[0];
  const tag = element.tagName.toLowerCase();
  if (tag === 'button') return 'button';
  if (tag === 'a') return element.hasAttribute('href') ? 'link' : undefined;
  if (tag === 'textarea') return 'textbox';
  if (/^h[1-6]$/.test(tag)) return 'heading';
  if (tag === 'dialog') return 'dialog';
  if (tag === 'output') return 'status';
  if (tag !== 'input') return undefined;
  const type = (element.getAttribute('type') ?? 'text').toLowerCase();
  if (type === 'checkbox') return 'checkbox';
  if (BUTTON.has(type)) return 'button';
  return TEXTBOX.has(type) ? 'textbox' : undefined;
};

const spoken = (node: Node): string => {
  if (node.nodeType === node.TEXT_NODE) return node.nodeValue ?? '';
  if ((node as Element).getAttribute?.('aria-hidden') === 'true') return '';
  return [...node.childNodes].map(spoken).join('');
};

const labelOf = (element: Element): string | undefined => {
  const aria = element.getAttribute('aria-label');
  if (aria) return clean(aria);
  const by = element.getAttribute('aria-labelledby');
  if (by)
    return clean(
      by
        .split(/\s+/)
        .map((id) => element.ownerDocument.getElementById(id)?.textContent)
        .join(' '),
    );
  const labels = (element as { readonly labels?: NodeListOf<HTMLLabelElement> })
    .labels;
  if (labels && labels.length > 0)
    return clean([...labels].map((label) => label.textContent).join(' '));
  return undefined;
};

const nameOf = (element: Element): string => {
  const label = labelOf(element);
  if (label !== undefined) return label;
  if (
    element.tagName.toLowerCase() === 'input' &&
    BUTTON.has((element.getAttribute('type') ?? '').toLowerCase())
  )
    return clean((element as HTMLInputElement).value);
  return clean(spoken(element));
};

const matches = (element: Element, locator: Locator): boolean => {
  if (locator.by === 'role')
    return (
      roleOf(element) === locator.value &&
      (locator.name === undefined || nameOf(element) === locator.name)
    );
  if (locator.by === 'label') return labelOf(element) === locator.value;
  return (
    clean(element.textContent) === locator.value &&
    ![...element.children].some(
      (child) => clean(child.textContent) === locator.value,
    )
  );
};

const isKeptClosed = (element: Element) =>
  element.closest('[inert]') !== null &&
  getComputedStyle(element).visibility === 'hidden';

const hidden = (element: Element) =>
  element.closest('[hidden], [aria-hidden="true"]') !== null ||
  isKeptClosed(element);

const isOutside = (screen: ParentNode, element: Element) =>
  screen.nodeType === screen.DOCUMENT_NODE &&
  element.closest('[data-outside-app]') !== null;

export const findAll = (
  screen: ParentNode,
  locator: Locator,
): ReadonlyArray<Element> =>
  [...screen.querySelectorAll('*')].filter(
    (element) =>
      matches(element, locator) &&
      !hidden(element) &&
      !isOutside(screen, element),
  );

export const find = (
  screen: ParentNode,
  locator: Locator,
): Element | undefined => findAll(screen, locator)[0];

const written = ({ by, value, name }: Locator): string =>
  by === 'role'
    ? name === undefined
      ? value
      : `${value} ${JSON.stringify(name)}`
    : `${by} ${JSON.stringify(value)}`;

const disabled = (element: Element) =>
  element.matches(':disabled') ||
  element.getAttribute('aria-disabled') === 'true';

const valueOf = (element: Element): string | undefined =>
  'value' in element && typeof element.value === 'string'
    ? element.value
    : undefined;

export const failing = (screen: ParentNode, seen: Seen): string | undefined => {
  const { locator, is, expected } =
    seen._tag === 'Locator'
      ? { locator: seen, is: 'there' as const, expected: undefined }
      : seen;
  const what = written(locator);
  const element = find(screen, locator);
  if (is === 'absent') return element ? `${what} is there` : undefined;
  if (!element) return `no ${what}`;
  if (is === 'disabled')
    return disabled(element) ? undefined : `${what} is not disabled`;
  if (is === 'text') {
    const text = clean(element.textContent);
    return text === expected
      ? undefined
      : `${what} has the text ${JSON.stringify(text)}, not ${JSON.stringify(expected)}`;
  }
  if (is === 'value') {
    const value = valueOf(element);
    if (value === undefined) return `${what} is not a field`;
    return value === expected
      ? undefined
      : `${what} has the value ${JSON.stringify(value)}, not ${JSON.stringify(expected)}`;
  }
  return undefined;
};

const isDrawn = (element: Element) =>
  element.checkVisibility?.({ visibilityProperty: true }) ?? true;

const isIn = (element: Element, hit: Element) =>
  element.contains(hit) ||
  hit.contains(element) ||
  hit.closest('label')?.contains(element) === true;

const covering = (element: Element): string | undefined => {
  const page = element.ownerDocument;
  const { left, top, width, height } = element.getBoundingClientRect();
  if (width === 0 || height === 0 || page.elementsFromPoint === undefined)
    return undefined;
  const hit = page
    .elementsFromPoint(left + width / 2, top + height / 2)
    .find((one) => one.closest('[data-outside-app]') === null);
  if (hit === undefined) return 'is off the screen';
  return isIn(element, hit) ? undefined : 'has something over it';
};

const isInView = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= element.ownerDocument.defaultView!.innerHeight;
};

export const isInSight = (element: Element): boolean =>
  isInView(element) && covering(element) === undefined;

type Files = ReadonlyArray<File>;

type Found = { readonly element: Element } | { readonly reason: string };

export const found = (screen: ParentNode, locator: Locator): Found => {
  const what = written(locator);
  const drawn = findAll(screen, locator).filter(isDrawn);
  const [element, ...others] = drawn.filter(
    (one) => one.closest('[inert]') === null,
  );
  if (element === undefined)
    return { reason: drawn.length > 0 ? `${what} is inert` : `no ${what}` };
  if (others.length > 0)
    return { reason: `${others.length + 1} of ${what}: tell them apart` };
  if (disabled(element)) return { reason: `${what} is disabled` };
  return { element };
};

const fire = (element: Element, event: Event) =>
  void element.dispatchEvent(event);

const scrollTo = (element: Element) => {
  const window = element.ownerDocument.defaultView!;
  fire(element, new window.WheelEvent('wheel', { bubbles: true }));
  element.scrollIntoView?.({ block: 'center', inline: 'nearest' });
};

export const reachable = (screen: ParentNode, locator: Locator): Found => {
  const one = found(screen, locator);
  if ('reason' in one) return one;
  const { element } = one;
  if (!isInSight(element)) scrollTo(element);
  const over = covering(element);
  return over === undefined ? one : { reason: `${written(locator)} ${over}` };
};

export const clickOn = (element: Element): void => {
  const window = element.ownerDocument.defaultView!;
  (element as HTMLElement).focus?.();
  fire(
    element,
    new window.MouseEvent('click', { bubbles: true, cancelable: true }),
  );
};

export const holdOn = (element: Element): void => {
  const window = element.ownerDocument.defaultView!;
  const { left, top, width, height } = element.getBoundingClientRect();
  fire(
    element,
    new window.MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: left + width / 2,
      clientY: top + height / 2,
    }),
  );
};

export const typeInto = (
  element: Element,
  text: string,
): string | undefined => {
  const window = element.ownerDocument.defaultView!;
  const field =
    element instanceof window.HTMLInputElement ||
    element instanceof window.HTMLTextAreaElement;
  if (!field) return 'it is not a field';
  element.focus();
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    'value',
  )?.set?.call(element, text);
  fire(element, new window.Event('input', { bubbles: true }));
  fire(element, new window.Event('change', { bubbles: true }));
  return undefined;
};

const carrying = (window: Window & typeof globalThis, files: Files) => {
  const carried = new window.DataTransfer();
  for (const file of files) carried.items.add(file);
  return carried;
};

export const chooseIn = (
  element: Element,
  files: ReadonlyArray<File>,
): string | undefined => {
  const window = element.ownerDocument.defaultView!;
  if (!(element instanceof window.HTMLInputElement) || element.type !== 'file')
    return 'it takes no files';
  if (files.length > 1 && !element.multiple) return 'it takes one file';
  element.files = carrying(window, files).files;
  fire(element, new window.Event('input', { bubbles: true }));
  fire(element, new window.Event('change', { bubbles: true }));
  return undefined;
};

export const pasteInto = (element: Element, files: Files): void => {
  const window = element.ownerDocument.defaultView!;
  (element as HTMLElement).focus?.();
  fire(
    element,
    new window.ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: carrying(window, files),
    }),
  );
};

export const dragOver = (
  element: Element,
  files: Files,
): { readonly drop: () => void } => {
  const window = element.ownerDocument.defaultView!;
  const has = (name: 'dragover' | 'drop') =>
    fire(
      element,
      new window.DragEvent(name, {
        bubbles: true,
        cancelable: true,
        dataTransfer: carrying(window, files),
      }),
    );
  has('dragover');
  return { drop: () => has('drop') };
};

export const canScroll = (element: Element): boolean =>
  element.scrollHeight > element.clientHeight;

export const scrollBy = (element: Element, pixels: number): void => {
  const window = element.ownerDocument.defaultView!;
  fire(
    element,
    new window.WheelEvent('wheel', { bubbles: true, deltaY: pixels }),
  );
  element.scrollTop += pixels;
};

/**
 * Finding things on the screen as a person does, for a person's acts and `see`.
 *
 * `role` finds by ARIA role, written or a common element's own, and by
 * accessible name: `aria-label`, `aria-labelledby`, a `<label>`, else its
 * text. `label` finds what is labelled so; `text` the innermost element with
 * that text. Hidden elements are left out. The roles known are in
 * docs/flows.md: it is no full accessibility engine.
 */
export const Locator = {
  role: (role: string, options: { readonly name?: string } = {}): Locator =>
    made('role', role, options.name),
  label: (text: string): Locator => made('label', text),
  text: (text: string): Locator => made('text', text),
};
