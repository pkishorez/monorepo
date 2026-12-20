import type { Tagged } from '../../core/index.ts';
import type { Cursor } from './cursor.ts';
import { messageOf, show } from './show.ts';
import type { Rules } from './types.ts';

export interface Move {
  readonly line: string;
  readonly run: (cursor: Cursor) => void;
}

const listOf = <Args>(
  given:
    | ReadonlyArray<Tagged>
    | ((args: Args) => ReadonlyArray<Tagged>)
    | undefined,
  args: Args,
): ReadonlyArray<Tagged> =>
  given === undefined ? [] : typeof given === 'function' ? given(args) : given;

export const sending = (message: Tagged): Move => ({
  line: `.send(${show(message)})`,
  run: (cursor) => void cursor.send(message),
});

export const movesOf = (cursor: Cursor, rules: Rules<any>): Array<Move> => {
  const moves: Array<Move> = (rules.props ?? []).map((props) => ({
    line: `.props(${show(props)})`,
    run: (at) => void at.props(props),
  }));
  const resolving = (name: string, message: Tagged, key?: string): Move => {
    const rest: [Tagged] | [string, Tagged] =
      key === undefined ? [message] : [key, message];
    return {
      line: `.resolve(${[name, ...rest].map(show).join(', ')})`,
      run: (at) => void at.resolve(name, ...rest),
    };
  };
  const asked = new Set<string>();
  for (const running of cursor.running) {
    if (running.kind === 'worker')
      moves.push(
        ...listOf(rules.workers?.[running.name], running.key).map((message) =>
          resolving(running.name, message, running.key),
        ),
      );
    else if (!asked.has(running.name)) {
      asked.add(running.name);
      moves.push(
        ...listOf(rules.commands?.[running.name], running.args).map((message) =>
          resolving(running.name, message),
        ),
      );
    }
  }
  const lines = new Set<string>();
  return moves.filter(({ line }) => {
    if (lines.has(line)) return false;
    lines.add(line);
    return true;
  });
};

const broken = (
  name: string,
  rule: () => boolean | void,
): string | undefined => {
  try {
    return rule() === false ? `the ${name} returned false` : undefined;
  } catch (error) {
    return `the ${name} threw: ${messageOf(error)}`;
  }
};

export const step = (
  cursor: Cursor,
  move: Move,
  rules: Rules<any>,
  lines: Array<string>,
): string | undefined => {
  cursor.updates.length = 0;
  lines.push(move.line);
  try {
    move.run(cursor);
  } catch (error) {
    return `the step threw: ${messageOf(error)}`;
  }
  const { invariant, transition } = rules;
  for (const update of transition ? cursor.updates : []) {
    const reason = broken('transition', () => transition!(update));
    if (reason !== undefined)
      return `${reason} on ${show(update.message)}, from ${show(update.before.state)} ${show(update.before.model)} to ${show(update.after.state)} ${show(update.after.model)}`;
  }
  const reason = invariant
    ? broken('invariant', () => invariant(cursor.current))
    : undefined;
  if (reason !== undefined) return reason;
  for (const emit of cursor.unacknowledged) {
    lines.push(`.emitted(${show(emit)})`);
    cursor.emitted(emit);
  }
  return undefined;
};

export const report = (
  what: string,
  reason: string,
  lines: ReadonlyArray<string>,
  cursor: Cursor,
): string => {
  const [first, ...steps] = lines;
  const running = cursor.running.map(({ name }) => name);
  return [
    `Story.${what}: ${reason}:`,
    '',
    [first, ...steps.map((line) => `  ${line}`)].join('\n'),
    '',
    `  state: ${show(cursor.state)}`,
    `  model: ${show(cursor.model)}`,
    `  running: ${running.length === 0 ? 'nothing' : running.join(', ')}`,
  ].join('\n');
};

export const opening = (actor: { readonly name: string }, mounted: unknown) =>
  `Story.start(${actor.name}${mounted === undefined ? '' : `, ${show(mounted)}`})`;
