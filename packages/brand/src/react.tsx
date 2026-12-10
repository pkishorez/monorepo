import { MARKS } from './marks.ts';
import type { MarkId } from './marks.ts';
import { TILE_RADIUS } from './tile.ts';

/*
 * A mark in a page, in the page's own theme: on its tile, the tile in the
 * theme's text colour and the picture in its page colour, read from the
 * web platform's tokens, so it follows every switch with no code. Bare,
 * the picture alone in `currentColor`, as an icon among icons, such as a
 * tab in a tab bar.
 */

export type MarkProps = {
  readonly id: MarkId;
  readonly className?: string;
  /** What a screen reader says; without it the mark is hidden from one, as a mark beside its name should be. */
  readonly label?: string;
  /** The picture alone, in `currentColor`, with no tile. */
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
