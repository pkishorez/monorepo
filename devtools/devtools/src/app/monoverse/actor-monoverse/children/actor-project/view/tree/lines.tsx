import { memo } from 'react';

import { byTouch } from '../../../../view/shared/index.js';
import type { Tie, Towards } from '../../logic/shared/index.js';
import { rowHeight } from './row.js';

export const lane = byTouch ? 36 : 44;

const edge = lane - 2;
const widest = edge - 4;
const apart = { uses: -3.5, usedBy: 3.5 } as const;
const colours = {
  uses: 'var(--outline-uses)',
  usedBy: 'var(--outline-used-by)',
} as const;

interface Line {
  readonly key: string;
  readonly d: string;
  readonly colour: string;
  readonly start: number;
  readonly end: number;
}

const middleOf = (index: number) => index * rowHeight + rowHeight / 2;

const lineOf = (
  path: string,
  towards: Towards,
  broken: boolean,
  selectedAt: number,
  at: number,
): Line => {
  const own = middleOf(selectedAt) + apart[towards];
  const far = middleOf(at) + apart[towards];
  const [start, end] = towards === 'uses' ? [own, far] : [far, own];
  const bend = Math.min(widest, 14 + Math.abs(at - selectedAt) * 5) / 0.75;
  return {
    key: `${path} ${towards}`,
    d: `M${edge} ${start}C${edge - bend} ${start} ${edge - bend} ${end} ${edge - 5} ${end}`,
    colour: broken ? 'var(--outline-broken)' : colours[towards],
    start,
    end,
  };
};

export const Lines = memo(function Lines({
  selectedAt,
  ties,
  indexOf,
}: {
  readonly selectedAt: number;
  readonly ties: ReadonlyMap<string, Tie>;
  readonly indexOf: ReadonlyMap<string, number>;
}) {
  const lines = [...ties].flatMap(([path, { towards, broken }]) => {
    const at = indexOf.get(path);
    return at === undefined || at === selectedAt
      ? []
      : towards.map((way) => lineOf(path, way, broken, selectedAt, at));
  });
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width={lane}
      height={1}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {lines.map(({ key, d, colour, start, end }) => (
        <g key={key} stroke={colour} fill={colour}>
          <path
            className="tree-line"
            d={d}
            fill="none"
            pathLength={1}
            strokeWidth={2}
          />
          <g className="tree-line-end">
            <circle cx={edge} cy={start} r={1.5} />
            <path
              d={`M${edge - 6} ${end - 3.5}L${edge + 0.5} ${end}L${edge - 6} ${end + 3.5}Z`}
            />
          </g>
        </g>
      ))}
    </svg>
  );
});
