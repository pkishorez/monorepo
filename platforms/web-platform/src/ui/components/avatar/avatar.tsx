import { useState } from 'react';
import type { ComponentProps } from 'react';
import { IMAGE_CLASS, avatarClass } from './styles.ts';
import type { AvatarSize } from './styles.ts';

/*
 * A person as a circle: their picture, or the first letter of their name
 * while there is none, or it fails to load. The letter is drawn under the
 * picture, so a slow picture never leaves the circle empty, and it is
 * hidden from screen readers: the name beside it, or the button around
 * it, says who it is. A picture drawn on the server can fail before the
 * page hydrates, so its error is missed: one already done and empty is
 * dropped as it is put on the page.
 */

export type AvatarProps = Omit<
  ComponentProps<'span'>,
  'className' | 'children'
> & {
  /** Whose it is: its first letter shows while there is no picture. */
  readonly name: string;
  /** The picture's URL, or nothing for the letter alone. */
  readonly src?: string | null;
  /** `default`, 32px, or `lg`, 40px. */
  readonly size?: AvatarSize;
  /** Added last, so it wins over the avatar's own classes. */
  readonly className?: string;
};

export function Avatar({
  name,
  src,
  size = 'default',
  className,
  ...props
}: AvatarProps) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <span
      data-slot="avatar"
      aria-hidden="true"
      {...props}
      className={avatarClass(size, className)}
    >
      {initialOf(name)}
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          ref={(image) => {
            if (image?.complete === true && image.naturalWidth === 0)
              setFailed(src);
          }}
          onError={() => setFailed(src)}
          className={IMAGE_CLASS}
        />
      ) : null}
    </span>
  );
}

/** The first letter of a name, as an avatar shows it. */
export const initialOf = (name: string): string =>
  name.trim().charAt(0).toUpperCase();
