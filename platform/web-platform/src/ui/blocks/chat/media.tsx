import { FileIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { fileSize, InPlaceVideo } from '../../components/shared/index.ts';
import { cn } from '../../foundations/index.ts';
import { Gallery, GalleryItem } from '../gallery/index.ts';
import { ListCaption, ListText, ListTitle } from '../list/index.ts';
import {
  FILE_LINK_CLASS,
  FILE_ROW_CLASS,
  MEDIA_CLASS,
  MEDIA_FIT,
  MEDIA_GONE_CLASS,
  MEDIA_ROW_CLASS,
  MEDIA_SIZE,
} from './styles.ts';

const FIRST_FRAME = '#t=0.001';

export type MediaProps = {
  readonly kind: 'picture' | 'video';
  /** What it is called, for a screen reader and under it in the Gallery. */
  readonly name: string;
  /** Where it is, or null while that is not known: its room is kept. */
  readonly address: string | null;
  /** It is not there any more. */
  readonly isGone?: boolean;
  /** It can't be shown from its address: a press opens the file instead. */
  readonly isBroken?: boolean;
  /** Its room: `reply` for one in the text, `row` for one in a `MediaRow`. */
  readonly size?: keyof typeof MEDIA_SIZE;
  /** It is there to see. */
  readonly onLoaded?: () => void;
  /** It could not be loaded from its address. */
  readonly onFailed?: () => void;
};

/**
 * A picture or a video of a reply, in a room that is the same before it loads.
 *
 * Put it in a `Gallery`, which a press opens. A video in the text plays where
 * it is, until it is out of sight.
 */
export function Media({
  kind,
  name,
  address,
  isGone = false,
  isBroken = false,
  size = 'reply',
  onLoaded,
  onFailed,
}: MediaProps) {
  const frame = cn(MEDIA_CLASS, MEDIA_SIZE[size]);
  const fit = MEDIA_FIT[size];
  if (isGone)
    return (
      <div className={cn(frame, 'bg-transparent')}>
        <p className={MEDIA_GONE_CLASS}>
          {size === 'row' ? 'No longer there' : `${name} is no longer there`}
        </p>
      </div>
    );
  if (address === null)
    return <div role="img" aria-busy aria-label={name} className={frame} />;
  if (isBroken)
    return (
      <a
        {...opening(address, name)}
        aria-label={`Open ${name}`}
        className={cn(frame, 'bg-transparent no-underline')}
      >
        <span className={MEDIA_GONE_CLASS}>
          {size === 'row'
            ? 'Can’t be shown'
            : `${name} can’t be shown here. Open the file`}
        </span>
      </a>
    );
  if (kind === 'video' && size === 'reply')
    return (
      <div className={frame}>
        <InPlaceVideo
          key={address}
          src={`${address}${FIRST_FRAME}`}
          aria-label={name}
          className={fit}
          onLoadedData={onLoaded}
          onError={onFailed}
        />
      </div>
    );
  return (
    <GalleryItem
      aria-label={name}
      caption={name}
      view={
        kind === 'video' ? (
          <video src={address} autoPlay loop muted playsInline />
        ) : (
          <img src={address} alt={name} />
        )
      }
      className={frame}
    >
      {kind === 'video' ? (
        <video
          src={`${address}${FIRST_FRAME}`}
          muted
          playsInline
          preload="metadata"
          className={fit}
          onLoadedData={onLoaded}
          onError={onFailed}
        />
      ) : (
        <img
          src={address}
          alt=""
          decoding="async"
          loading="lazy"
          className={fit}
          onLoad={onLoaded}
          onError={onFailed}
        />
      )}
    </GalleryItem>
  );
}

export type MediaRowProps = {
  /** What screen readers call the row. */
  readonly label: string;
  /** Each a `Media` with `size="row"`. */
  readonly children: ReactNode;
};

/** Pictures and videos in one row that scrolls sideways, as tall before they load as after. */
export function MediaRow({ label, children }: MediaRowProps) {
  return (
    <Gallery>
      <div role="group" aria-label={label} className={MEDIA_ROW_CLASS}>
        {children}
      </div>
    </Gallery>
  );
}

const opening = (address: string, name: string) => ({
  href: address,
  target: '_blank',
  rel: 'noreferrer',
  download: name,
});

export type FileRowProps = {
  readonly name: string;
  /** How large it is, or null while that is not known. */
  readonly bytes: number | null;
  /** Where it is, or null while that is not known. */
  readonly address: string | null;
  /** It is not there any more. */
  readonly isGone?: boolean;
};

/** A file of a reply: its name and size, and a press that opens it, or downloads what a browser can't show. */
export function FileRow({
  name,
  bytes,
  address,
  isGone = false,
}: FileRowProps) {
  const inside = (
    <>
      <FileIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
      <ListText>
        <ListTitle>{name}</ListTitle>
        <ListCaption>
          {isGone ? 'No longer there' : bytes === null ? '…' : fileSize(bytes)}
        </ListCaption>
      </ListText>
    </>
  );
  return address === null || isGone ? (
    <div aria-busy={!isGone} className={FILE_ROW_CLASS}>
      {inside}
    </div>
  ) : (
    <a
      {...opening(address, name)}
      className={cn(
        FILE_ROW_CLASS,
        'press [--press-weight:0.5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-fine:hover:bg-foreground/5',
      )}
    >
      {inside}
    </a>
  );
}

/** A file named in the middle of a sentence: a link that opens it, and plain words while there is nothing to open. */
export function FileLink({
  name,
  address,
  isGone = false,
}: Pick<FileRowProps, 'name' | 'address' | 'isGone'>) {
  return address === null || isGone ? (
    <span>
      {name}
      {isGone && (
        <span className="text-muted-foreground"> (no longer there)</span>
      )}
    </span>
  ) : (
    <a {...opening(address, name)} className={FILE_LINK_CLASS}>
      {name}
    </a>
  );
}
