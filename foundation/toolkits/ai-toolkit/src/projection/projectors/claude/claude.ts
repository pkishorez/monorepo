import type {
  PermissionResult,
  PermissionUpdate,
} from '@anthropic-ai/claude-agent-sdk';
import type {
  ClaudeAnswer,
  ClaudeRequest,
  ElicitationAsk,
  Out,
  ToolRequest,
} from '../../../harness/claude/contract/index.ts';
import {
  contentOfReply,
  make,
  type Projector,
  type Reply,
} from '../../shared/index.ts';
import { project, questionOf } from './project.ts';
import { itemsOf } from './tools.ts';

const DECLINED = 'The user declined.';

const forSession = (
  suggestions: ReadonlyArray<PermissionUpdate> | undefined,
): Array<PermissionUpdate> => {
  const all = suggestions ?? [];
  const rules = all.filter((suggestion) => suggestion.type === 'addRules');
  return rules.length > 0
    ? rules.map((rule) => ({ ...rule, destination: 'session' as const }))
    : all.filter((suggestion) => suggestion.destination === 'session');
};

const elicitationAnswer = (
  request: ElicitationAsk,
  reply: Reply,
): ClaudeAnswer => {
  if (reply === null) return { action: 'decline' };
  const { elicitation } = request;
  if (elicitation.mode === 'url' || elicitation.requestedSchema === undefined)
    return {
      action:
        reply['decision']?.choices[0] === 'decline' ? 'decline' : 'accept',
    };
  return {
    action: 'accept',
    content: contentOfReply(elicitation.requestedSchema, reply),
  };
};

const toolAnswer = (request: ToolRequest, reply: Reply): PermissionResult => {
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
      ...(decision === 'always'
        ? { updatedPermissions: forSession(request.options.suggestions) }
        : {}),
    };
  return { behavior: 'deny', message: given?.text ?? DECLINED };
};

const answer = (request: ClaudeRequest, reply: Reply): ClaudeAnswer =>
  'elicitation' in request
    ? elicitationAnswer(request, reply)
    : toolAnswer(request, reply);

export const claude: Projector<Out, ClaudeRequest, ClaudeAnswer> = make(
  project,
  {
    answer,
    question: questionOf,
    requestId: (request) => request.options.requestId,
    isDelta: (out) =>
      out._tag === 'Record' && out.record.type === 'stream_event',
  },
);
