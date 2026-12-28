import type {
  ContentBlock,
  SessionNotification,
} from '@agentclientprotocol/sdk/unstable';
import type {
  Answer,
  Answered,
  Request,
} from '../../../harness/antigravity/contract/index.ts';
import {
  contentOfReply,
  isObject,
  type Projector,
  type Reply,
} from '../../shared/index.ts';
import { promptOf, questionOf, raw, usageOf } from './project.ts';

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

export const antigravity: Projector<
  SessionNotification,
  ReadonlyArray<ContentBlock>,
  Answered | undefined,
  Request,
  Answer
> = { raw, steered: promptOf, ended: usageOf, question: questionOf, answer };
