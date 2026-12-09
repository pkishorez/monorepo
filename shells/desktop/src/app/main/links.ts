/*
 * The URLs the app is opened with on its scheme, the shell's id: where the
 * system browser's sign-in ends, `app.example.notes://signed-in?...`.
 * macOS hands them to the running app (`open-url`); Windows and Linux
 * start the app again with the URL among its arguments, which the first
 * instance receives (`second-instance`). A URL that arrives before any
 * plugin listens is kept for the first listener.
 */

type Listener = (url: string) => void;

/** The app's scheme links: `open` takes each one, `listen` hands them on. */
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

  /** The scheme link among a new instance's arguments, if any. */
  const fromArgs = (args: ReadonlyArray<string>) => {
    for (const arg of args) open(arg);
  };

  return { open, listen, fromArgs };
};
