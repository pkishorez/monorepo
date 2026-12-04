import type {
  Antigravity,
  ConfigValue,
} from '@kestack/ai-toolkit/harness/antigravity';
import { antigravity } from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import {
  DEFAULT_LEVEL,
  DEFAULT_MODEL,
  PERMISSIONS,
  type Settings,
} from '../../../../../contract/index.ts';
import type { Driver, Turn } from '../../contract/index.ts';
import { CANNOT, why } from './driver.ts';

type Service = Antigravity['Service'];

const configOf = (settings: Settings): Array<ConfigValue> => {
  const mode = (
    PERMISSIONS.antigravity[settings.permission] ??
    PERMISSIONS.antigravity[DEFAULT_LEVEL]
  )?.mode;
  return [
    ...(settings.model === DEFAULT_MODEL
      ? []
      : [{ configId: 'model', value: settings.model }]),
    ...(settings.effort === null
      ? []
      : [{ configId: 'thought_level', value: settings.effort }]),
    ...(mode === undefined ? [] : [{ configId: 'mode', value: mode }]),
  ];
};

const promptOf = ({ text, images }: Turn) => [
  { type: 'text' as const, text },
  ...images.map(({ mediaType, data }) => ({
    type: 'image' as const,
    data,
    mimeType: mediaType,
  })),
];

export const antigravityDriver = (service: Service): Driver => {
  const live = (native: string) =>
    Effect.map(service.live, (all) => all.find(({ id }) => id === native));
  const plain = <A, E extends { readonly message: string }>(
    stream: Stream.Stream<A, E>,
  ) => Stream.mapError(stream, why);

  return {
    create: (turn) =>
      plain(
        service.create({
          session: { cwd: turn.folder, mcpServers: [] },
          prompt: promptOf(turn),
          config: configOf(turn.settings),
        }),
      ),
    send: (native, turn, mode) =>
      plain(
        service.send({
          session: { sessionId: native, cwd: turn.folder, mcpServers: [] },
          prompt: promptOf(turn),
          config: configOf(turn.settings),
          mode,
        }),
      ),
    fork: null,
    aside: null,
    cancel: (native) => Effect.ignore(service.cancel(native)),
    questions: (native) =>
      service
        .watch(native)
        .pipe(
          Stream.map(({ requests }) =>
            requests.map((request) => antigravity.requestId(request)),
          ),
        ),
    answer: (native, request, reply) =>
      Effect.gen(function* () {
        const asked = (yield* live(native))?.requests.find(
          (each) => antigravity.requestId(each) === request,
        );
        if (asked === undefined) return 'notAsked' as const;
        const answer = antigravity.answer(asked, reply);
        if (answer === undefined) return { why: CANNOT };
        const responded = yield* Effect.result(
          service.respond(native, asked.id, answer),
        );
        return responded._tag === 'Success'
          ? ('answered' as const)
          : { why: responded.failure.message };
      }),
    apply: () => Effect.void,
    skills: (folder) =>
      Effect.map(service.live, (all) =>
        (all.find(({ cwd }) => cwd === folder)?.commands ?? []).map(
          ({ name, description }) => ({ name, description }),
        ),
      ),
  };
};
