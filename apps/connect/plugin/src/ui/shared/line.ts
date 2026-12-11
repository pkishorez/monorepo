import { Option, Schema } from 'effect';
import { connectHost, pageOfHost } from '@kestack/connect-protocol/forward';
import {
  noPhone,
  PHONE_WAIT,
  PhoneAnswered,
  type PhoneAnswer,
  type PhoneAsk,
  type PhoneAsked,
  type PhoneNews,
  type PhoneOffers,
  PhoneTold,
  type Touch,
} from '@kestack/connect-protocol/frame';

export interface Line {
  readonly ask: (
    ask: PhoneAsk,
    options?: { readonly wait?: number },
  ) => Promise<PhoneAnswer | null>;
  readonly offers: () => Promise<PhoneOffers>;
  readonly hear: (listener: (news: PhoneNews) => void) => () => void;
}

const answered = Schema.decodeUnknownOption(PhoneAnswered);

const told = Schema.decodeUnknownOption(PhoneTold);

type Framed = {
  readonly location: Location & { readonly ancestorOrigins?: DOMStringList };
};

export const hubOrigin = (): string | null => {
  const here = (globalThis as unknown as Framed).location;
  const page = pageOfHost(here.hostname);
  if (page !== null) return `https://${connectHost(page)}`;
  const above = here.ancestorOrigins;
  return above !== undefined && above.length > 0 ? above[0]! : null;
};

let made = 0;

const freshId = () => `${Date.now().toString(36)}-${(made += 1)}`;

export const lineTo = (parent: Window, origin: string): Line => {
  const waiting = new Map<string, (answer: PhoneAnswer) => void>();
  const listeners = new Set<(news: PhoneNews) => void>();
  addEventListener('message', (event: MessageEvent) => {
    if (event.source !== parent || event.origin !== origin) return;
    const answer = answered(event.data);
    if (Option.isSome(answer)) {
      waiting.get(answer.value.id)?.(answer.value.answer);
      return;
    }
    const news = told(event.data);
    if (Option.isSome(news))
      for (const listener of listeners) listener(news.value.news);
  });
  const ask: Line['ask'] = (asked, options = {}) =>
    new Promise((done) => {
      const id = freshId();
      const timer = setTimeout(() => {
        waiting.delete(id);
        done(null);
      }, options.wait ?? PHONE_WAIT);
      waiting.set(id, (answer) => {
        clearTimeout(timer);
        waiting.delete(id);
        done(answer);
      });
      const message: PhoneAsked = { _tag: 'PhoneAsked', id, ask: asked };
      parent.postMessage(message, origin);
    });
  let offered: Promise<PhoneOffers> | undefined;
  return {
    ask,
    offers: () =>
      (offered ??= ask({ _tag: 'Hello' }).then((answer) =>
        answer?._tag === 'Phone' ? answer.offers : noPhone,
      )),
    hear: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

let line: Line | null | undefined;

export const lineHere = (): Line | null => {
  if (line !== undefined) return line;
  if (typeof window === 'undefined' || window.parent === window)
    return (line = null);
  const origin = hubOrigin();
  return (line = origin === null ? null : lineTo(window.parent, origin));
};

const feelOver = (here: Line, touch: Touch): void =>
  void here.offers().then((offers) => {
    if (offers.feel) void here.ask({ _tag: 'Feel', touch });
  });

export const feelHere = (touch: Touch): void => {
  const here = lineHere();
  if (here !== null) feelOver(here, touch);
};

export const buzzHere = (here = lineHere()): void => {
  if (typeof navigator.vibrate === 'function' || here === null) return;
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: () => {
      feelOver(here, 'tap');
      return true;
    },
  });
};
