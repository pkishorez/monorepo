import type {
  Answer,
  FormCreated,
  Out,
  Request,
} from '../../../harness/opencode/contract/index.ts';
import { make, type Projector, type Reply } from '../../shared/index.ts';
import { project, questionOf } from './project.ts';

type Field = FormCreated['data']['form']['fields'][number];

type Value = string | number | boolean | ReadonlyArray<string>;

const DELTAS = new Set([
  'session.text.delta',
  'session.reasoning.delta',
  'session.tool.input.delta',
  'session.compaction.delta',
]);

const valueOf = (
  field: Field,
  given: { readonly choices: ReadonlyArray<string>; readonly text?: string },
): Value | undefined => {
  const first = given.choices[0];
  switch (field.type) {
    case 'boolean':
      return first === undefined ? undefined : first === 'true';
    case 'multiselect':
      return [...given.choices, ...(given.text ? [given.text] : [])];
    case 'number':
    case 'integer': {
      const value = Number(given.text ?? first);
      return Number.isFinite(value) ? value : undefined;
    }
    case 'string':
      return given.text ?? first;
    default:
      return undefined;
  }
};

const formAnswer = (
  form: FormCreated['data']['form'],
  reply: NonNullable<Reply>,
): Answer => {
  const answer: Record<string, Value> = {};
  for (const field of form.fields) {
    const given = reply[field.key];
    if (given === undefined) continue;
    const value = valueOf(field, given);
    if (value !== undefined) answer[field.key] = value;
  }
  return { answer };
};

const answer = (request: Request, reply: Reply): Answer | undefined => {
  if (request.type === 'form.created')
    return reply === null ? undefined : formAnswer(request.data.form, reply);
  const given = reply?.['decision'];
  const decision = given?.choices[0];
  if (decision === 'allow') return { decision: 'once' };
  if (decision === 'always') return { decision: 'always' };
  return {
    decision: 'reject',
    ...(given?.text === undefined ? {} : { message: given.text }),
  };
};

export const opencode: Projector<Out, Request, Answer> = make(project, {
  answer,
  question: questionOf,
  requestId: (request) =>
    request.type === 'permission.asked'
      ? request.data.id
      : request.data.form.id,
  isDelta: (out) => out._tag === 'Record' && DELTAS.has(out.record.type),
});
