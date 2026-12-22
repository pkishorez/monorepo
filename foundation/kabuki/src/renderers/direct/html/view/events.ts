import { viewSend } from '../../../../shared/app/index.ts';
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
interface Listener {
  owner: Drawn;
  handler: unknown;
  type: string;
  next: Listener | undefined;
}
const listeners = new WeakMap<Element, Listener>();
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
  if (message !== undefined) viewSend(owner.instance)(message);
};

export class Events {
  readonly #types = new Set<string>();
  constructor(
    readonly host: Element,
    readonly inspect = false,
  ) {}
  readonly #hear = (event: Event) => {
    for (const element of event.composedPath()) {
      if (element === this.host || event.cancelBubble) return;
      if (!(element instanceof Element)) continue;
      const field = controlled.get(element);
      if (field?.events === this) {
        if (event.type === 'compositionstart') composing.add(element);
        if (event.type === 'compositionend') composing.delete(element);
        if (
          event.type === 'input' ||
          event.type === 'change' ||
          event.type === 'compositionend'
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
      for (let entry = listeners.get(element); entry; entry = entry.next)
        if (entry.type === event.type && entry.owner.events === this)
          deliver(element, event, entry);
    }
  };
  #listen(type: string) {
    if (this.#types.has(type)) return;
    this.#types.add(type);
    this.host.addEventListener(type, this.#hear);
  }
  field(element: Element, owner: Drawn) {
    controlled.set(element, owner);
    for (const type of [
      'input',
      'change',
      'compositionstart',
      'compositionend',
    ])
      this.#listen(type);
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
    let last = listeners.get(element);
    if (last) {
      while (last.next) last = last.next;
      last.next = entry;
    } else listeners.set(element, entry);
    return undefined;
  }
  leave() {
    for (const type of this.#types)
      this.host.removeEventListener(type, this.#hear);
    this.#types.clear();
  }
}
