import type { Download } from '../../../contract/index.ts';

const CHANNEL = 'kestack-background-download';

/** What one context tells the others: the page's tabs and the worker. */
export type Message =
  | { readonly type: 'change'; readonly download: Download }
  | { readonly type: 'removed'; readonly id: string };

export interface Channel {
  readonly post: (message: Message) => void;
  readonly listen: (receive: (message: Message) => void) => () => void;
  readonly close: () => void;
}

const silent: Channel = {
  post: () => {},
  listen: () => () => {},
  close: () => {},
};

/** One BroadcastChannel per context; it never hears its own messages. */
export const openChannel = (): Channel => {
  if (typeof BroadcastChannel === 'undefined') return silent;
  const channel = new BroadcastChannel(CHANNEL);
  const receivers = new Set<(message: Message) => void>();
  channel.onmessage = (event: MessageEvent<Message>) => {
    for (const receive of receivers) receive(event.data);
  };
  return {
    post: (message) => channel.postMessage(message),
    listen: (receive) => {
      receivers.add(receive);
      return () => receivers.delete(receive);
    },
    close: () => channel.close(),
  };
};
