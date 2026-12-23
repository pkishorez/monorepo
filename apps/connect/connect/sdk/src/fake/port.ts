import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';

type Listener = (event: { readonly data: unknown }) => void;

const end = (heard: Set<Listener>, told: Set<Listener>): Port => ({
  postMessage: (data) => {
    queueMicrotask(() => {
      for (const listener of told) listener({ data });
    });
  },
  addEventListener: (_, listener) => void heard.add(listener),
  removeEventListener: (_, listener) => void heard.delete(listener),
});

export const portPair = (): readonly [Port, Port] => {
  const one = new Set<Listener>();
  const other = new Set<Listener>();
  return [end(one, other), end(other, one)];
};
