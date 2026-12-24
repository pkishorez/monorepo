import type { Drawn } from './draw.ts';
import type { Part } from './html.ts';

const composing = new WeakSet<Element>();
const controlled = new WeakMap<Element, Drawn>();
const isText = (
  node: Element,
): node is HTMLInputElement | HTMLTextAreaElement =>
  node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;

export const setField = (node: Element, name: string, value: unknown) => {
  if (composing.has(node)) return;
  if (name === 'value' && isText(node)) {
    const next = String(value ?? '');
    if (node.value === next) return;
    const start = node.selectionStart,
      end = node.selectionEnd,
      dir = node.selectionDirection;
    node.value = next;
    if (start !== null && end !== null && document.activeElement === node)
      node.setSelectionRange(start, end, dir ?? undefined);
  } else if (Reflect.get(node, name) !== value) Reflect.set(node, name, value);
};

const bubbles = new Set([
  'click',
  'dblclick',
  'input',
  'change',
  'submit',
  'keydown',
  'keyup',
  'pointerdown',
  'pointerup',
  'compositionstart',
  'compositionend',
]);
const edits = new Set([
  'input',
  'change',
  'compositionstart',
  'compositionend',
]);
interface Listener {
  owner: Drawn;
  handler: unknown;
  type: string;
  next: Listener | undefined;
}
const FIRST_LISTENER = Symbol('@kestack/kabuki/listener');
type Heard = Element & { [FIRST_LISTENER]?: Listener };
const deliver = (
  element: Element,
  event: Event,
  { owner, handler }: Listener,
) => {
  if (!owner.active) return;
  if (event.type === 'submit') event.preventDefault();
  const message =
    typeof handler === 'function'
      ? handler(
          {
            element,
            event,
            get value() {
              return (element as HTMLInputElement).value;
            },
            get checked() {
              return (element as HTMLInputElement).checked;
            },
            get files() {
              return (element as HTMLInputElement).files;
            },
            get selectedIndex() {
              return (element as HTMLSelectElement).selectedIndex;
            },
            get key() {
              return (event as KeyboardEvent).key;
            },
            get code() {
              return (event as KeyboardEvent).code;
            },
            get button() {
              return (event as MouseEvent).button;
            },
            get clientX() {
              return (event as MouseEvent).clientX;
            },
            get clientY() {
              return (event as MouseEvent).clientY;
            },
            get shiftKey() {
              return (event as MouseEvent).shiftKey;
            },
            get ctrlKey() {
              return (event as MouseEvent).ctrlKey;
            },
            get altKey() {
              return (event as MouseEvent).altKey;
            },
            get metaKey() {
              return (event as MouseEvent).metaKey;
            },
          },
          owner.self,
        )
      : handler;
  if (message !== undefined) owner.tell(message);
};

export class Events {
  readonly #types = new Set<string>();
  constructor(
    readonly host: Element,
    readonly inspect = false,
  ) {}
  readonly #hear = (event: Event) => {
    if (event.cancelBubble) return;
    const { type } = event;
    let stopped = false;
    const editing = edits.has(type);
    for (const element of event.composedPath() as Element[]) {
      if (element === this.host) return;
      if (type === 'change' && element instanceof HTMLSelectElement)
        for (const owner of new Set(
          Array.from(element.options, (option) => controlled.get(option)),
        ))
          if (owner?.events === this) owner.refresh();
      const field = editing ? controlled.get(element) : undefined;
      if (field?.events === this) {
        if (type === 'compositionstart') composing.add(element);
        if (type === 'compositionend') composing.delete(element);
        if (
          type === 'input' ||
          type === 'change' ||
          type === 'compositionend'
        ) {
          field.refresh();
          if (
            element instanceof HTMLInputElement &&
            element.type === 'radio' &&
            element.name
          ) {
            for (const radio of element.ownerDocument.getElementsByName(
              element.name,
            ))
              if (
                radio instanceof HTMLInputElement &&
                radio.form === element.form
              )
                controlled.get(radio)?.refresh();
          }
        }
      }
      for (
        let entry = (element as Heard)[FIRST_LISTENER];
        entry;
        entry = entry.next
      )
        if (entry.type === type && entry.owner.events === this) {
          deliver(element, event, entry);
          stopped = event.cancelBubble;
        }
      if (stopped) return;
    }
  };
  #listen(type: string) {
    if (this.#types.has(type)) return;
    this.#types.add(type);
    this.host.addEventListener(type, this.#hear);
  }
  field(element: Element, owner: Drawn) {
    controlled.set(element, owner);
    for (const type of edits) this.#listen(type);
  }
  on(
    element: Element,
    owner: Drawn,
    type: string,
    handler: unknown,
  ): Part | undefined {
    const entry: Listener = { owner, type, handler, next: undefined };
    if (!bubbles.has(type)) {
      const listen = (event: Event) => deliver(element, event, entry);
      element.addEventListener(type, listen);
      return { leave: () => element.removeEventListener(type, listen) };
    }
    this.#listen(type);
    let last = (element as Heard)[FIRST_LISTENER];
    if (last) {
      while (last.next) last = last.next;
      last.next = entry;
    } else (element as Heard)[FIRST_LISTENER] = entry;
    return undefined;
  }
  leave() {
    for (const type of this.#types)
      this.host.removeEventListener(type, this.#hear);
    this.#types.clear();
  }
}
