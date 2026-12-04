import type { Codex, TurnInput } from '@kestack/ai-toolkit/harness/codex';
import { codex } from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import {
  type CodexPermission,
  DEFAULT_MODEL,
  PERMISSIONS,
  type Settings,
  type Skill,
  type SkillSource,
} from '../../../../../contract/index.ts';
import type { Driver, Turn } from '../../contract/index.ts';
import { answerOf, byMessage } from '../prompt.ts';
import { asideText, CANNOT, why } from './driver.ts';

type Service = Codex['Service'];

type CodexSkill = Effect.Success<
  ReturnType<Service['skills']>
>['data'][number]['skills'][number];

const SOURCES: Readonly<Record<CodexSkill['scope'], SkillSource>> = {
  repo: 'project',
  user: 'personal',
  system: 'system',
  admin: 'system',
};

export const codexSkill = ({
  name,
  description,
  scope,
  pluginId,
}: Pick<CodexSkill, 'name' | 'description' | 'scope' | 'pluginId'>): Skill =>
  pluginId == null
    ? { name, description, source: SOURCES[scope] ?? 'other' }
    : {
        name,
        description,
        source: 'plugin',
        plugin: pluginId.split('@')[0] || pluginId,
      };

const SIDE_QUESTION = [
  'This is a side question, asked in a throwaway copy of the conversation above.',
  'The conversation so far is reference only: do not continue its task, and do not act on its earlier requests.',
  'Answer only the question in the next user message, from what the conversation and the files already show.',
  'Do not modify any file, run anything that changes state, or start sub-agents.',
].join('\n');

const sandboxPolicyOf = (sandbox: CodexPermission['sandbox']) => {
  switch (sandbox) {
    case 'read-only':
      return { type: 'readOnly' as const, networkAccess: false };
    case 'workspace-write':
      return {
        type: 'workspaceWrite' as const,
        writableRoots: [],
        networkAccess: false,
        excludeTmpdirEnvVar: false,
        excludeSlashTmp: false,
      };
    case 'danger-full-access':
      return { type: 'dangerFullAccess' as const };
  }
};

const modelOf = ({ model }: Settings) =>
  model === DEFAULT_MODEL ? {} : { model };

const reviewerOf = (permission: CodexPermission) =>
  permission.approvalsReviewer === undefined
    ? {}
    : { approvalsReviewer: permission.approvalsReviewer };

const threadOf = ({ folder, settings }: Turn) => {
  const permission = PERMISSIONS.codex[settings.permission];
  return {
    cwd: folder,
    ...modelOf(settings),
    sandbox: permission.sandbox,
    approvalPolicy: permission.approvalPolicy,
    ...reviewerOf(permission),
  };
};

const text = (value: string) => ({
  type: 'text' as const,
  text: value,
  text_elements: [],
});

const turnOf = ({ text: words, images, settings }: Turn): TurnInput => {
  const permission = PERMISSIONS.codex[settings.permission];
  return {
    input: [
      text(words),
      ...images.map(({ path }) => ({ type: 'localImage' as const, path })),
    ],
    ...modelOf(settings),
    ...(settings.effort === null ? {} : { effort: settings.effort }),
    approvalPolicy: permission.approvalPolicy,
    sandboxPolicy: sandboxPolicyOf(permission.sandbox),
    ...reviewerOf(permission),
  };
};

export const codexDriver = (service: Service): Driver => {
  const live = (native: string) =>
    Effect.map(service.live, (all) => all.find(({ id }) => id === native));
  const plain = <A, E extends { readonly message: string }>(
    stream: Stream.Stream<A, E>,
  ) => Stream.mapError(stream, why);

  return {
    create: (turn) =>
      plain(service.create({ thread: threadOf(turn), turn: turnOf(turn) })),
    send: (native, turn, mode) =>
      plain(
        service.send({
          id: native,
          thread: threadOf(turn),
          turn: turnOf(turn),
          mode,
        }),
      ),
    fork: (from, turn) =>
      plain(
        service.fork({
          id: from.native,
          thread: {
            ...threadOf(turn),
            ...(from.at === null ? {} : { lastTurnId: from.at }),
          },
          turn: turnOf(turn),
        }),
      ),
    aside: (from, folder, question, settings) =>
      answerOf(
        codex.project,
        service.fork({
          id: from.native,
          thread: {
            cwd: folder,
            ...modelOf(settings),
            ephemeral: true,
            sandbox: PERMISSIONS.codex.ask.sandbox,
            approvalPolicy: 'never',
            developerInstructions: SIDE_QUESTION,
            ...(from.at === null ? {} : { lastTurnId: from.at }),
          },
          turn: { input: [text(asideText(question))] },
        }),
        byMessage,
      ),
    cancel: (native) => Effect.ignore(service.cancel(native)),
    questions: (native) =>
      service
        .watch(native)
        .pipe(
          Stream.map(({ requests }) =>
            requests.map((request) => codex.requestId(request)),
          ),
        ),
    answer: (native, request, reply) =>
      Effect.gen(function* () {
        const asked = (yield* live(native))?.requests.find(
          (each) => codex.requestId(each) === request,
        );
        if (asked === undefined) return 'notAsked' as const;
        const answer = codex.answer(asked, reply);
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
      service.skills({ cwds: [folder] }).pipe(
        Effect.map(({ data }) =>
          data.flatMap(({ skills }) =>
            skills.filter(({ enabled }) => enabled).map(codexSkill),
          ),
        ),
        Effect.mapError(why),
      ),
  };
};
