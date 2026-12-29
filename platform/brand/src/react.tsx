import { MARKS } from './marks.ts';
import type { MarkId } from './marks.ts';
import { POWERED_BY_SIZE, poweredByBody } from './powered-by.ts';
import { TILE_RADIUS } from './tile.ts';

export type MarkProps = {
  readonly id: MarkId;
  readonly className?: string;
  readonly label?: string;
  readonly bare?: boolean;
};

export function Mark({ id, className, label, bare = false }: MarkProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true })}
    >
      {!bare && (
        <rect
          width="20"
          height="20"
          rx={TILE_RADIUS}
          style={{ fill: 'var(--foreground)' }}
        />
      )}
      <g
        {...(bare ? {} : { style: { color: 'var(--background)' } })}
        dangerouslySetInnerHTML={{ __html: MARKS[id].body }}
      />
    </svg>
  );
}

export function PoweredBy({ className }: { readonly className?: string }) {
  return (
    <svg
      {...POWERED_BY_SIZE}
      viewBox={`0 0 ${POWERED_BY_SIZE.width} ${POWERED_BY_SIZE.height}`}
      className={className}
      role="img"
      aria-label="Powered by ke stack"
      dangerouslySetInnerHTML={{
        __html: poweredByBody({
          ink: 'currentColor',
          page: 'var(--background)',
        }),
      }}
    />
  );
}
