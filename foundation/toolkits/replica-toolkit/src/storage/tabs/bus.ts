export interface Bus {
  readonly send: (message: unknown) => void;
  readonly close: () => void;
}

export type Transport = (
  scope: string,
  heard: (message: unknown) => void,
) => Bus;

type BroadcastChannelLike = {
  postMessage(message: unknown): void;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  close(): void;
};

type BroadcastChannelClass = new (name: string) => BroadcastChannelLike;

export const silentTransport: Transport = () => ({
  send: () => {},
  close: () => {},
});

export const memoryTransport = (): Transport => {
  const rooms = new Map<string, Set<(message: unknown) => void>>();
  return (scope, heard) => {
    const room = rooms.get(scope) ?? new Set();
    rooms.set(scope, room);
    let open = true;
    const mine = (message: unknown) => {
      if (open) heard(message);
    };
    room.add(mine);
    return {
      send: (message) => {
        if (!open) return;
        for (const other of Array.from(room))
          if (other !== mine) other(message);
      },
      close: () => {
        open = false;
        room.delete(mine);
        if (room.size === 0) rooms.delete(scope);
      },
    };
  };
};

export const browserTransport = (): Transport | undefined => {
  const Channel = (
    globalThis as { readonly BroadcastChannel?: BroadcastChannelClass }
  ).BroadcastChannel;
  if (Channel === undefined) return undefined;
  return (scope, heard) => {
    const channel = new Channel(scope);
    channel.onmessage = (event) => heard(event.data);
    return {
      send: (message) => channel.postMessage(message),
      close: () => channel.close(),
    };
  };
};
