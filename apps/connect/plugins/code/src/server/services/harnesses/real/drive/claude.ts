import type {
  ClaudeOptions,
  ClaudeService,
  Prompt,
} from '@kestack/ai-toolkit/harness/claude';
import { claude } from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import { Disk } from '../../../disk/contract/index.ts';
import {
  claudePermission,
  DEFAULT_MODEL,
  type Settings,
  type Skill,
} from '../../../../../contract/index.ts';
import type { Driver, Turn } from '../../contract/index.ts';
import { answerOf, byMessage } from '../prompt.ts';
import { asideText, CANNOT, why } from './driver.ts';

export const claudeSkill = (
  {
    name,
    description,
  }: { readonly name: string; readonly description: string },
  project: ReadonlySet<string>,
  personal: ReadonlySet<string>,
): Skill => {
  if (personal.has(name)) return { name, description, source: 'personal' };
  if (project.has(name)) return { name, description, source: 'project' };
  const at = name.indexOf(':');
  if (at > 0)
    return { name, description, source: 'plugin', plugin: name.slice(0, at) };
  return { name, description, source: 'other' };
};

const skillsIn = (disk: Disk['Service'], root: string) =>
  disk.folders(`${root}/.claude/skills`).pipe(
    Effect.map((inside) => new Set(inside.map(({ name }) => name))),
    Effect.catch(() => Effect.succeed(new Set<string>())),
  );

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
  disk: Disk['Service'],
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
      Effect.gen(function* () {
        const { commands } = yield* service
          .about({ cwd: folder })
          .pipe(Effect.mapError(why));
        const project = yield* skillsIn(disk, folder);
        const personal = yield* skillsIn(disk, yield* disk.home);
        return commands
          .filter(({ builtin }) => !builtin)
          .map((command) => claudeSkill(command, project, personal));
      }),
  };
};
