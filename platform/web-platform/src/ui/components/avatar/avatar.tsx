import { useState } from 'react';
import type { ComponentProps } from 'react';
import { IMAGE_CLASS, avatarClass } from './styles.ts';
import type { AvatarSize } from './styles.ts';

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

/**
 * A person as a circle: their picture, or their name's first letter.
 *
 * The letter sits under the picture, so a slow or broken picture never
 * leaves the circle empty. It is hidden from screen readers: the name
 * beside it, or the button around it, says who it is.
 */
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
            if (failedBeforeHydration(image)) setFailed(src);
          }}
          onError={() => setFailed(src)}
          className={IMAGE_CLASS}
        />
      ) : null}
    </span>
  );
}

const failedBeforeHydration = (image: HTMLImageElement | null): boolean =>
  image?.complete === true && image.naturalWidth === 0;

/** The first letter of a name, as an avatar shows it. */
export const initialOf = (name: string): string =>
  name.trim().charAt(0).toUpperCase();
