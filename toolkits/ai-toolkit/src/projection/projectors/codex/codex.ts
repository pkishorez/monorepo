import type {
  Answer,
  Out,
  ServerRequest,
} from '../../../harness/codex/contract/index.ts';
import {
  contentOfReply,
  make,
  type Projector,
  type Reply,
} from '../../shared/index.ts';
import { isToolApproval, project, questionOf } from './project.ts';

const chosen = (reply: Reply): string | undefined =>
  reply?.['decision']?.choices[0];

const decisionOf = (
  available: ReadonlyArray<unknown> | null | undefined,
  reply: Reply,
): unknown => {
  const id = chosen(reply);
  if (id === undefined) return 'decline';
  return (
    (available ?? []).find(
      (one) => typeof one === 'object' && one !== null && id in one,
    ) ?? id
  );
};

const answer = (request: ServerRequest, reply: Reply): Answer | undefined => {
  switch (request.method) {
    case 'item/commandExecution/requestApproval':
      return {
        decision: decisionOf(request.params.availableDecisions, reply),
      } as Answer;
    case 'item/fileChange/requestApproval':
      return { decision: decisionOf(undefined, reply) } as Answer;
    case 'item/permissions/requestApproval': {
      const id = chosen(reply);
      const { network, fileSystem } = request.params.permissions;
      return id === 'accept' || id === 'acceptForSession'
        ? {
            permissions: {
              ...(network === null ? {} : { network }),
              ...(fileSystem === null ? {} : { fileSystem }),
            },
            scope: id === 'accept' ? 'turn' : 'session',
          }
        : { permissions: {}, scope: 'turn' };
    }
    case 'item/tool/requestUserInput':
      return {
        answers: Object.fromEntries(
          request.params.questions.flatMap((question) => {
            const given = reply?.[question.id];
            if (given === undefined) return [];
            return [
              [
                question.id,
                {
                  answers: [
                    ...given.choices,
                    ...(given.text ? [given.text] : []),
                  ],
                },
              ],
            ];
          }),
        ),
      };
    case 'mcpServer/elicitation/request': {
      const { params } = request;
      if (reply === null)
        return { action: 'decline', content: null, _meta: null };
      if (isToolApproval(params)) {
        const id = chosen(reply);
        if (id !== 'accept' && id !== 'acceptForSession')
          return { action: 'decline', content: null, _meta: null };
        return {
          action: 'accept',
          content: {},
          _meta: id === 'acceptForSession' ? { persist: 'session' } : null,
        };
      }
      if (params.mode !== 'form')
        return {
          action: chosen(reply) === 'accept' ? 'accept' : 'decline',
          content: null,
          _meta: null,
        };
      return {
        action: 'accept',
        content: contentOfReply(params.requestedSchema, reply),
        _meta: null,
      };
    }
    default:
      return undefined;
  }
};

export const codex: Projector<Out, ServerRequest, Answer> = make(project, {
  answer,
  question: questionOf,
  requestId: (request) => String(request.id),
  isDelta: (out) =>
    out._tag === 'Record' &&
    (out.record.method.endsWith('/delta') ||
      out.record.method.endsWith('Delta')),
});
