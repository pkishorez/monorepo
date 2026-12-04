import type { Image } from '@kestack/ai-toolkit/projection';
import { Gallery, GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { cn } from '@kestack/web-platform/ui/foundations';

const srcOf = ({ data, mediaType, url }: Image) =>
  data !== undefined
    ? `data:${mediaType ?? 'image/png'};base64,${data}`
    : (url ?? null);

export function Images({
  images,
  className,
}: {
  readonly images: ReadonlyArray<Image>;
  readonly className?: string;
}) {
  const shown = images.flatMap((image) => {
    const src = srcOf(image);
    return src === null ? [] : [src];
  });
  if (shown.length === 0) return null;
  return (
    <Gallery>
      <ul
        aria-label="Images"
        className={cn(
          'flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-1',
          className,
        )}
      >
        {shown.map((src, at) => (
          <li key={at} className="shrink-0 snap-start">
            <GalleryItem
              aria-label={`Open image ${at + 1}`}
              view={
                <img
                  src={src}
                  alt=""
                  className="max-h-[80dvh] max-w-[90vw] object-contain"
                />
              }
              className="block cursor-zoom-in rounded-lg border border-border bg-muted/50 p-1"
            >
              <img
                src={src}
                alt=""
                loading="lazy"
                className="h-24 w-auto max-w-44 rounded-md object-contain sm:h-32 sm:max-w-60"
              />
            </GalleryItem>
          </li>
        ))}
      </ul>
    </Gallery>
  );
}
