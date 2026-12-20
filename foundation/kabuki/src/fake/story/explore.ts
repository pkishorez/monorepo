import { MutableHashSet } from 'effect';
import type { AnyActor, Tagged } from '../../core/index.ts';
import { Cursor, start } from './cursor.ts';
import type { State } from './cursor.ts';
import { everyMessage } from './messages.ts';
import { movesOf, opening, report, sending, step } from './moves.ts';
import type { Move } from './moves.ts';
import type { ExploreOptions, Explored } from './types.ts';

interface Node {
  readonly parent: Node | undefined;
  readonly lines: ReadonlyArray<string>;
}

const count = (name: string, value: number, least: number): number => {
  if (!Number.isSafeInteger(value) || value < least)
    throw new Error(
      `Story.explore: \`${name}\` must be an integer of at least ${least}, got ${value}`,
    );
  return value;
};

const keyOf = (cursor: Cursor): ReadonlyArray<unknown> => {
  const { state, model, props, children } = cursor.snapshot.root;
  return [state, model, props, children, cursor.running];
};

const pathOf = (node: Node): Array<string> => {
  const parts: Array<ReadonlyArray<string>> = [];
  for (let at: Node | undefined = node; at; at = at.parent)
    parts.push(at.lines);
  return parts.reverse().flat();
};

export const explore = (
  actor: AnyActor,
  mounted: unknown,
  options: ExploreOptions<any>,
): Explored => {
  const depth = count('depth', options.depth, 0);
  const budget = count('states', options.states ?? 10_000, 1);
  const listed = options.messages ?? everyMessage(actor);
  const messagesAt = (cursor: Cursor): ReadonlyArray<Tagged> =>
    typeof listed === 'function' ? listed(cursor.model) : listed;

  const visit = (parent: Node | undefined, cursor: Cursor, move: Move) => {
    const lines: Array<string> = [];
    const problem = step(cursor, move, options, lines);
    const node: Node = { parent, lines };
    if (problem !== undefined)
      throw new Error(report('explore', problem, pathOf(node), cursor));
    return node;
  };

  const first = start(actor, mounted as never);
  const root = visit(undefined, first, {
    line: opening(actor, mounted),
    run: () => {},
  });
  const seen = MutableHashSet.make(keyOf(first));
  let frontier: Array<readonly [Node, State]> = [[root, first.saved]];
  for (let level = 1; level <= depth; level++) {
    const next: typeof frontier = [];
    for (const [node, state] of frontier) {
      const here = Cursor.at(actor, state);
      const moves = [
        ...messagesAt(here).map(sending),
        ...movesOf(here, options),
      ];
      for (const move of moves) {
        const cursor = Cursor.at(actor, state);
        const child = visit(node, cursor, move);
        const key = keyOf(cursor);
        if (MutableHashSet.has(seen, key)) continue;
        if (MutableHashSet.size(seen) >= budget)
          throw new Error(
            `Story.explore: the budget of ${budget} states ran out at depth ${level} of ${depth}, so nothing is claimed: raise \`states\` or lower \`depth\``,
          );
        MutableHashSet.add(seen, key);
        next.push([child, cursor.saved]);
      }
    }
    if (next.length === 0)
      return { states: MutableHashSet.size(seen), closed: true };
    frontier = next;
  }
  return { states: MutableHashSet.size(seen), closed: false };
};
