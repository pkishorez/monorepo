import { Effect, FiberHandle, Layer, Stream, SubscriptionRef } from 'effect';
import {
  type Browser,
  CookiesFailed,
  type SetupState,
  type SetupStatus,
  type SetupStepName,
} from '../../../../plugin.ts';
import { Machine, type Tool } from '../../machine/contract/index.ts';
import { type Fetched, Speech } from '../../speech/contract/index.ts';
import { Setup, type SetupLine } from '../contract/index.ts';

const TOOLS: ReadonlyArray<Tool> = ['ffmpeg', 'ffprobe', 'yt-dlp', 'claude'];

const TITLES: Record<SetupStepName, string> = {
  ffmpeg: 'ffmpeg',
  ffprobe: 'ffprobe',
  'yt-dlp': 'yt-dlp',
  claude: 'Claude Code',
  cookies: "yt-dlp uses your browser's cookies",
  'speech-runtime': 'Speech runtime',
  'speech-model': 'Speech model',
  ready: 'Ready',
};

const ORDER: ReadonlyArray<SetupStepName> = [
  ...TOOLS,
  'cookies',
  'speech-runtime',
  'speech-model',
  'ready',
];

const COMMAND: Record<Tool, string> = {
  ffmpeg: 'brew install ffmpeg',
  ffprobe: 'brew install ffmpeg',
  'yt-dlp': 'brew install yt-dlp',
  claude: 'npm install -g @anthropic-ai/claude-code',
};

const INSTALL: Record<Tool, string> = {
  ffmpeg: 'Install it with `brew install ffmpeg`, then retry.',
  ffprobe:
    'It comes with ffmpeg: install it with `brew install ffmpeg`, then retry.',
  'yt-dlp': 'Install it with `brew install yt-dlp`, then retry.',
  claude:
    'Install Claude Code with `npm install -g @anthropic-ai/claude-code`, run `claude` once to sign in, then retry.',
};

const MISSING: Record<Tool, string> = {
  ffmpeg: 'ffmpeg is not installed on this computer.',
  ffprobe: 'ffprobe is not installed on this computer.',
  'yt-dlp': 'yt-dlp is not installed on this computer.',
  claude: 'Claude Code is not installed on this computer.',
};

const PENDING: SetupStatus = { _tag: 'Pending' };

export const initialSetup: SetupState = {
  ready: false,
  running: false,
  steps: ORDER.map((name) => ({ name, title: TITLES[name], status: PENDING })),
};

const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;

const detailOf = ({ done, total }: Fetched) =>
  total === null
    ? `${megabytes(done)} downloaded`
    : `${megabytes(done)} of ${megabytes(total)}`;

const percentOf = ({ done, total }: Fetched) =>
  total === null || total <= 0
    ? null
    : Math.min(100, Math.floor((done / total) * 100));

export const isReady = (state: SetupState) =>
  state.steps.every(
    ({ name, status }) =>
      name === 'ready' || status._tag === 'Done' || status._tag === 'Warning',
  );

const READY_LINE = 'Ready to make videos';

const lineOf = (state: SetupState): SetupLine | null => {
  const fetching = state.steps.find(({ status }) => status._tag === 'Running');
  if (fetching !== undefined && fetching.status._tag === 'Running') {
    const { percent } = fetching.status;
    const shown = percent === null ? '' : ` ${Math.floor(percent / 10) * 10}%`;
    return {
      text: `Downloading ${fetching.title.toLowerCase()}${shown}`,
      kind: 'success',
    };
  }
  if (state.running) return null;
  if (state.ready) return { text: READY_LINE, kind: 'success' };
  const blocked = state.steps.find(({ status }) => status._tag === 'Blocked');
  return blocked === undefined || blocked.status._tag !== 'Blocked'
    ? null
    : {
        text: `Videos wait for Setup: ${blocked.status.message}`,
        kind: 'warning',
      };
};

const open = Effect.gen(function* () {
  const machine = yield* Machine;
  const speech = yield* Speech;
  const state = yield* SubscriptionRef.make(initialSetup);
  const runner = yield* FiberHandle.make<void>();

  const set = (name: SetupStepName, status: SetupStatus) =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      steps: now.steps.map((step) =>
        step.name === name ? { ...step, status } : step,
      ),
    }));

  const tool = (name: Tool) =>
    Effect.flatMap(machine.has(name), (found) =>
      set(
        name,
        found
          ? { _tag: 'Done', detail: null }
          : {
              _tag: 'Blocked',
              message: MISSING[name],
              instruction: INSTALL[name],
              command: COMMAND[name],
            },
      ),
    );

  const cookies = Effect.gen(function* () {
    const { configured, file } = yield* machine.cookies;
    if (configured)
      return yield* set('cookies', { _tag: 'Done', detail: file });
    yield* set('cookies', {
      _tag: 'Warning',
      message:
        "yt-dlp does not use your browser's cookies, so YouTube may refuse some downloads as a bot. Let it use a browser you are signed in to YouTube with.",
      browsers: yield* machine.browsers,
    });
  });

  const fetched = (
    name: SetupStepName,
    installed: Effect.Effect<boolean>,
    install: (
      progress: (fetched: Fetched) => Effect.Effect<void>,
    ) => Effect.Effect<void, { readonly message: string }>,
  ) =>
    Effect.gen(function* () {
      if (yield* installed)
        return yield* set(name, { _tag: 'Done', detail: null });
      yield* set(name, { _tag: 'Running', percent: 0, detail: 'starting' });
      let shown = -1;
      const result = yield* install((now) => {
        const percent = percentOf(now);
        if (percent !== null && percent === shown) return Effect.void;
        shown = percent ?? shown;
        return set(name, { _tag: 'Running', percent, detail: detailOf(now) });
      }).pipe(Effect.result);
      yield* result._tag === 'Success'
        ? set(name, { _tag: 'Done', detail: null })
        : set(name, {
            _tag: 'Blocked',
            message: result.failure.message,
            instruction:
              'Check that this computer is online and has room on its disk, then retry.',
            command: null,
          });
    });

  const run = Effect.gen(function* () {
    yield* SubscriptionRef.set(state, { ...initialSetup, running: true });
    yield* Effect.forEach(TOOLS, tool, { concurrency: 'unbounded' });
    yield* cookies;
    yield* fetched(
      'speech-runtime',
      speech.runtimeInstalled,
      speech.installRuntime,
    );
    yield* fetched('speech-model', speech.modelInstalled, speech.installModel);
    const now = yield* SubscriptionRef.get(state);
    const ready = isReady(now);
    yield* set('ready', ready ? { _tag: 'Done', detail: null } : PENDING);
    yield* SubscriptionRef.update(state, (after) => ({
      ...after,
      ready,
      running: false,
    }));
  });

  return Setup.of({
    changes: SubscriptionRef.changes(state),
    current: SubscriptionRef.get(state),
    ready: SubscriptionRef.changes(state).pipe(
      Stream.filter(({ ready }) => ready),
      Stream.runHead,
      Effect.asVoid,
    ),
    retry: Effect.asVoid(FiberHandle.run(runner, run, { onlyIfMissing: true })),
    setCookies: (browser: Browser) =>
      machine.useBrowserCookies(browser).pipe(
        Effect.mapError(
          (error) => new CookiesFailed({ message: error.message }),
        ),
        Effect.andThen(cookies),
      ),
    lines: SubscriptionRef.changes(state).pipe(
      Stream.map(lineOf),
      Stream.filter((line): line is SetupLine => line !== null),
      Stream.changesWith((a, b) => a.text === b.text && a.kind === b.kind),
      Stream.dropWhile(({ text }) => text === READY_LINE),
    ),
  });
});

export const SetupReal = Layer.effect(Setup, open);
