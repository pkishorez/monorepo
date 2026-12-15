import { isWithin } from '../../../../../../server/rpc/contract/index.js';
import type { Graph, Problem } from './graph.js';
import { ancestorsOf } from './paths.js';

export interface Finding {
  readonly path: string;
  readonly message: string;
  readonly where: string;
}

export function pathsWithProblems({ broken }: Graph): ReadonlySet<string> {
  return new Set(broken.flatMap(({ from }) => [from, ...ancestorsOf(from)]));
}

const findingOf = ({ from, message, line, column }: Problem): Finding => ({
  path: from,
  message,
  where: line === undefined ? from : `${from}:${line}:${column ?? 1}`,
});

export function findingsIn(
  { broken, warned }: Graph,
  path: string,
): {
  readonly problems: ReadonlyArray<Finding>;
  readonly warnings: ReadonlyArray<Finding>;
} {
  const within = (found: ReadonlyArray<Problem>) =>
    found.filter(({ from }) => isWithin(from, path)).map(findingOf);
  return { problems: within(broken), warnings: within(warned) };
}
