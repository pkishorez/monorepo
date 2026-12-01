import type {
  ClaudeOptions,
  ClaudeService,
  Prompt,
} from '@kestack/ai-toolkit/harness/claude';
import { claude } from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import {
  claudePermission,
  DEFAULT_MODEL,
  type Settings,
} from '../../../plugin.ts';
import { answerOf, byMessage } from '../../harnesses/index.ts';
import { asideText, CANNOT, type Driver, type Turn, why } from './driver.ts';

type ImageType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';

const promptOf = ({ text, images }: Turn): Prompt =>
  images.length === 0
    ? text
    : [
        { type: 'text', text },
        ...images.map(({ mediaType, data }) => ({
          type: 'image' as const,
          source: {
            type: 'base64' as const,
            media_type: mediaType as ImageType,
            data,
          },
        })),
      ];

const modelOf = ({ model }: Settings) =>
  model === DEFAULT_MODEL ? {} : { model };

export const claudeDriver = (
  service: ClaudeService,
  autoMode: (model: string) => Effect.Effect<boolean>,
): Driver => {
  const optionsOf = (settings: Settings) =>
    Effect.map(autoMode(settings.model), (auto): ClaudeOptions => ({
      ...modelOf(settings),
      ...(settings.effort === null ? {} : { effort: settings.effort }),
      ...claudePermission(settings.permission, auto),
    }));

  const run = (
    turn: Turn,
    start: (options: ClaudeOptions) => Stream.Stream<unknown, unknown>,
  ) =>
    Stream.unwrap(Effect.map(optionsOf(turn.settings), start)).pipe(
      Stream.mapError((error) => why(error as { message: string })),
    ) as ReturnType<Driver['create']>;

  const live = (native: string) =>
    Effect.map(service.live, (all) => all.find(({ id }) => id === native));

  return {
    create: (turn) =>
      run(turn, (options) =>
        service.create({ cwd: turn.folder, prompt: promptOf(turn), options }),
      ),
    send: (native, turn, mode) =>
      run(turn, (options) =>
        service.send({
          id: native,
          cwd: turn.folder,
          prompt: promptOf(turn),
          options,
          mode,
        }),
      ),
    fork: (from, turn) =>
      run(turn, (options) =>
        service.fork({
          id: from.native,
          ...(from.at === null ? {} : { at: from.at }),
          cwd: turn.folder,
          prompt: promptOf(turn),
          options,
        }),
      ),
    aside: (from, folder, question, settings) =>
      answerOf(
        claude.project,
        service.fork({
          id: from.native,
          ...(from.at === null ? {} : { at: from.at }),
          cwd: folder,
          prompt: asideText(question),
          options: {
            ...modelOf(settings),
            persistSession: false,
            tools: [],
            strictMcpConfig: true,
            maxTurns: 1,
            permissionMode: 'plan',
          },
        }),
        byMessage,
      ),
    cancel: (native) => Effect.ignore(service.cancel(native)),
    questions: (native) =>
      service
        .watch(native)
        .pipe(
          Stream.map(({ requests }) =>
            requests.map((request) => claude.requestId(request)),
          ),
        ),
    answer: (native, request, reply) =>
      Effect.gen(function* () {
        const asked = (yield* live(native))?.requests.find(
          (each) => claude.requestId(each) === request,
        );
        if (asked === undefined) return 'notAsked' as const;
        const answer = claude.answer(asked, reply);
        if (answer === undefined) return { why: CANNOT };
        const responded = yield* Effect.result(
          service.respond(native, request, answer),
        );
        return responded._tag === 'Success'
          ? ('answered' as const)
          : { why: responded.failure.message };
      }),
    apply: (native, settings) =>
      Effect.gen(function* () {
        if ((yield* live(native)) === undefined) return;
        const auto = yield* autoMode(settings.model);
        yield* service.setModel(
          native,
          settings.model === DEFAULT_MODEL ? undefined : settings.model,
        );
        yield* service.setPermissionMode(
          native,
          claudePermission(settings.permission, auto).permissionMode,
        );
        yield* service.applyFlagSettings(native, {
          effortLevel: settings.effort,
        });
      }).pipe(Effect.ignore),
    skills: (folder) =>
      service.about({ cwd: folder }).pipe(
        Effect.map(({ commands }) =>
          commands
            .filter(({ builtin }) => !builtin)
            .map(({ name, description }) => ({ name, description })),
        ),
        Effect.mapError(why),
      ),
  };
};
