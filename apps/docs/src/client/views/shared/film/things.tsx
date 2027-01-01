import { type Fill, Slab, Words } from './film.tsx';

export interface Cell {
  readonly says?: string;
  readonly width: number;
  readonly fill: Fill;
}

const BETWEEN_CELLS = 4;

export function Cells({
  cells,
  height = 32,
  textSize = 15,
}: {
  readonly cells: readonly Cell[];
  readonly height?: number;
  readonly textSize?: number;
}) {
  const all = cells.reduce(
    (sum, { width }) => sum + width,
    BETWEEN_CELLS * (cells.length - 1),
  );
  return cells.map(({ says, width, fill }, i) => {
    const before = cells
      .slice(0, i)
      .reduce((sum, one) => sum + one.width + BETWEEN_CELLS, 0);
    return (
      <g key={i} transform={`translate(${before + width / 2 - all / 2} 0)`}>
        <Slab
          size={[width, height]}
          fill={fill}
          textSize={textSize}
          {...(says !== undefined && { says })}
        />
      </g>
    );
  });
}

export function Sheet({
  size: [width, height],
  title,
  fill = 'panel',
}: {
  readonly size: readonly [width: number, height: number];
  readonly title?: string;
  readonly fill?: Fill;
}) {
  return (
    <>
      <rect
        x={-width / 2}
        y={-height / 2}
        width={width}
        height={height}
        rx="16"
        fill={fill === 'card' ? 'var(--card)' : 'var(--panel)'}
      />
      {title !== undefined && (
        <Words at={[0, -height / 2 + 20]} size={16}>
          {title}
        </Words>
      )}
    </>
  );
}

export function Ask({
  says,
  width,
}: {
  readonly says: string;
  readonly width: number;
}) {
  return (
    <>
      <path d="M-9 14L0 27L9 14Z" fill="var(--foreground)" />
      <rect
        x={-width / 2}
        y="-18"
        width={width}
        height="36"
        rx="18"
        fill="var(--foreground)"
      />
      <Words ink="var(--background)">{says}</Words>
    </>
  );
}

export function Drum({
  size: [width, height],
}: {
  readonly size: readonly [width: number, height: number];
}) {
  const x = width / 2;
  const y = height / 2;
  const lid = 13;
  return (
    <>
      <path
        d={`M${-x} ${lid - y}V${y - lid}A${x} ${lid} 0 0 0 ${x} ${y - lid}V${lid - y}Z`}
        fill="var(--panel)"
      />
      <ellipse cy={lid - y} rx={x} ry={lid} fill="var(--line)" />
    </>
  );
}
