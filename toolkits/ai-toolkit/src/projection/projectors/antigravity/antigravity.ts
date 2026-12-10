import type {
  Answer,
  Out,
  Request,
} from '../../../harness/antigravity/contract/index.ts';
import {
  contentOfReply,
  isObject,
  make,
  type Projector,
  type Reply,
} from '../../shared/index.ts';
import { project, questionOf } from './project.ts';

const answer = (request: Request, reply: Reply): Answer => {
  const chosen = reply?.['decision']?.choices[0];
  if (request.method === 'session/request_permission')
    return chosen === undefined
      ? { outcome: { outcome: 'cancelled' } }
      : { outcome: { outcome: 'selected', optionId: chosen } };
  if (reply === null) return { action: 'decline' };
  const params: unknown = request.params;
  const schema = isObject(params) ? params['requestedSchema'] : undefined;
  if (schema === undefined)
    return { action: chosen === 'accept' ? 'accept' : 'decline' };
  return { action: 'accept', content: contentOfReply(schema, reply) };
};

export const antigravity: Projector<Out, Request, Answer> = make(project, {
  answer,
  question: questionOf,
  requestId: (request) => String(request.id),
  isDelta: () => false,
});
