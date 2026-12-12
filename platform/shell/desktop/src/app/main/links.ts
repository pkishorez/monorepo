type Listener = (url: string) => void;

export const appLinks = (scheme: string) => {
  const listeners = new Set<Listener>();
  const waiting: string[] = [];
  const prefix = `${scheme.toLowerCase()}:`;

  const open = (url: string) => {
    if (!url.toLowerCase().startsWith(prefix)) return;
    if (listeners.size === 0) waiting.push(url);
    for (const listener of listeners) listener(url);
  };

  const listen = (listener: Listener) => {
    listeners.add(listener);
    for (const url of waiting.splice(0)) listener(url);
    return () => {
      listeners.delete(listener);
    };
  };

  const fromArgs = (args: ReadonlyArray<string>) => {
    for (const arg of args) open(arg);
  };

  return { open, listen, fromArgs };
};
