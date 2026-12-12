import { Effect } from 'effect';

export interface PendingLogin {
  readonly url: string;
  readonly code: string;
  readonly open: 'prompt' | 'auto';
}

export type Show = (login: PendingLogin) => Effect.Effect<void>;

export interface Terminal {
  readonly print: (line: string) => void;
  readonly interactive: boolean;
  readonly listen: (onKey: (key: string) => void) => () => void;
  readonly launch: (url: string) => void;
}

export const showIn =
  (terminal: Terminal): Show =>
  ({ url, code, open }) =>
    Effect.gen(function* () {
      terminal.print(`To sign in, open ${url}`);
      terminal.print(`and check it shows the code ${code}.`);
      if (!terminal.interactive) return;
      if (open === 'auto') {
        terminal.launch(url);
        return;
      }
      terminal.print('Press o to open it in your browser.');
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          terminal.listen((key) => {
            if (key.toLowerCase() === 'o') terminal.launch(url);
          }),
        ),
        (stop) => Effect.sync(stop),
      );
      return yield* Effect.never;
    }).pipe(Effect.scoped);

const launchCommand = (url: string): [string, string[]] =>
  process.platform === 'darwin'
    ? ['open', [url]]
    : process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', url]]
      : ['xdg-open', [url]];

export const processTerminal = (): Terminal => ({
  print: (line) => process.stderr.write(`${line}\n`),
  interactive: Boolean(process.stdin.isTTY && process.stderr.isTTY),
  listen: (onKey) => {
    const { stdin } = process;
    const wasRaw = stdin.isRaw;
    const onData = (data: Buffer | string) => {
      const key = data.toString();
      if (key === '\u0003') {
        stop();
        process.kill(process.pid, 'SIGINT');
        return;
      }
      onKey(key);
    };
    const stop = () => {
      stdin.off('data', onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    };
    stdin.setRawMode(true);
    stdin.on('data', onData);
    stdin.resume();
    return stop;
  },
  launch: (url) => {
    const [file, args] = launchCommand(url);
    void import('node:child_process').then(
      ({ spawn }) =>
        spawn(file, args, { detached: true, stdio: 'ignore' })
          .on('error', () => undefined)
          .unref(),
      () => undefined,
    );
  },
});
