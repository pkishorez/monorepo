import { Gallery, GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { cn } from '@kestack/web-platform/ui/foundations';
import type {
  ChatFile,
  FileToSend,
} from '../../../../../../../../../replica/index.ts';
import { isPicture, percentOf } from '../../../../../../shared/index.ts';
import { FileFace, RingOver } from '../../../../../../view/shared/index.ts';
import { useComing, useFile } from '../files.tsx';

interface One {
  readonly file: ChatFile;
  readonly here: FileToSend | null;
  readonly isSent: boolean;
}

const usePercentLeft = (here: FileToSend | null) => {
  const { arrived } = useComing();
  return here === null || here.isThere ? null : percentOf([here], arrived);
};

export function Files({
  files,
  isSent,
}: {
  readonly files: ReadonlyArray<ChatFile>;
  readonly isSent: boolean;
}) {
  const { toSend } = useComing();
  const ones = files.map((file) => {
    const here = toSend.find(({ fileId }) => fileId === file.fileId) ?? null;
    return { file, here, isSent };
  });
  const isShown = ({ file, here }: One) =>
    isPicture(here ?? file) || (here?.picture ?? null) !== null;
  const pictures = ones.filter(isShown);
  const others = ones.filter((one) => !isShown(one));
  return (
    <div className="ml-auto flex w-fit max-w-[min(85%,36rem)] flex-col items-end gap-1.5">
      {pictures.length > 0 && (
        <Gallery>
          <div className="flex flex-wrap justify-end gap-1.5">
            {pictures.map((one) => (
              <Picture
                key={one.file.fileId}
                {...one}
                isAlone={pictures.length === 1}
              />
            ))}
          </div>
        </Gallery>
      )}
      {others.map((one) => (
        <Other key={one.file.fileId} {...one} />
      ))}
    </div>
  );
}

function Picture(one: One & { readonly isAlone: boolean }) {
  const { file, here, isSent, isAlone } = one;
  const { address, isGone, isBroken, onLoaded, onFailed } = useFile(
    file.fileId,
    isSent,
  );
  const percent = usePercentLeft(here);
  const small = here?.picture ?? null;
  const shown = address ?? small;
  if (isBroken || (isGone && small === null)) return <Other {...one} />;
  return (
    <GalleryItem
      aria-label={file.name}
      caption={file.name}
      view={shown === null ? null : <img src={shown} alt={file.name} />}
      className={cn(
        'relative overflow-clip rounded-2xl bg-foreground/7 bg-cover bg-center',
        isAlone ? 'h-45 w-60' : 'size-32',
      )}
      style={small === null ? {} : { backgroundImage: `url(${small})` }}
    >
      {shown !== null && (
        <img
          src={shown}
          alt=""
          decoding="async"
          className="absolute inset-0 size-full object-cover"
          onLoad={onLoaded}
          onError={onFailed}
        />
      )}
      {percent !== null && <RingOver percent={percent} />}
    </GalleryItem>
  );
}

const CHIP_CLASS =
  'flex h-14 w-64 max-w-full items-center gap-2.5 rounded-2xl bg-foreground/7 pr-4 pl-2.5';

function Other({ file, here, isSent }: One) {
  const { address, isGone } = useFile(file.fileId, isSent);
  const percent = usePercentLeft(here);
  const face = (
    <FileFace
      file={here ?? file}
      percent={percent}
      {...(isGone && { line: 'No longer there' })}
    />
  );
  return address === null || isGone ? (
    <div className={CHIP_CLASS}>{face}</div>
  ) : (
    <a
      href={address}
      download={file.name}
      target="_blank"
      rel="noreferrer"
      className={cn(
        CHIP_CLASS,
        'press [--press-weight:0.5] pointer-fine:hover:bg-foreground/10',
      )}
    >
      {face}
    </a>
  );
}
