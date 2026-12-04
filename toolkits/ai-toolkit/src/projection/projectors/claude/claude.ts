import type { PermissionResult } from '@anthropic-ai/claude-agent-sdk';
import type {
  ClaudeRequest,
  Out,
} from '../../../harness/claude/contract/index.ts';
import { make, type Projector, type Reply } from '../../shared/index.ts';
import { project } from './project.ts';
import { itemsOf } from './tools.ts';

const DECLINED = 'The user declined.';

const answer = (request: ClaudeRequest, reply: Reply): PermissionResult => {
  if (reply === null) return { behavior: 'deny', message: DECLINED };
  if (request.toolName === 'AskUserQuestion') {
    const answers = Object.fromEntries(
      itemsOf(request.input).flatMap((item) => {
        const given = reply[item.id];
        if (given === undefined) return [];
        const words = [...given.choices, ...(given.text ? [given.text] : [])];
        return words.length === 0 ? [] : [[item.id, words.join(', ')]];
      }),
    );
    return {
      behavior: 'allow',
      updatedInput: { ...request.input, answers },
    };
  }
  const given = reply['decision'];
  const decision = given?.choices[0];
  if (decision === 'allow' || decision === 'always')
    return {
      behavior: 'allow',
      updatedInput: request.input,
      ...(decision === 'always' && request.options.suggestions !== undefined
        ? { updatedPermissions: request.options.suggestions }
        : {}),
    };
  return { behavior: 'deny', message: given?.text ?? DECLINED };
};

export const claude: Projector<Out, ClaudeRequest, PermissionResult> = make(
  project,
  {
    answer,
    requestId: (request) => request.options.requestId,
    isDelta: (out) =>
      out._tag === 'Record' && out.record.type === 'stream_event',
  },
);
