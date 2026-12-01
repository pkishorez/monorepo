import type { assetsShownOf } from '../logic/shared/index.ts';

export function Assets({ shown }: { shown: ReturnType<typeof assetsShownOf> }) {
  if (shown.length === 0) return null;
  return (
    <section aria-label="Assets" className="flex flex-col gap-3 pt-6">
      <h2 className="text-caption text-muted-foreground">Assets</h2>
      <ul className="grid grid-cols-2 gap-3">
        {shown.map((asset) => (
          <li key={asset.ref} className="flex min-w-0 flex-col gap-1">
            {asset.kind === 'image' ? (
              <img
                src={asset.url}
                alt={asset.name}
                loading="lazy"
                className="aspect-square w-full rounded-md bg-muted object-cover"
              />
            ) : asset.kind === 'video' ? (
              <video
                src={asset.url}
                controls
                playsInline
                preload="metadata"
                className="aspect-square w-full rounded-md bg-muted object-cover"
              />
            ) : (
              <a
                href={asset.url}
                target="_blank"
                rel="noreferrer"
                className="flex aspect-square w-full items-center justify-center rounded-md bg-muted text-caption"
              >
                Open
              </a>
            )}
            <span className="truncate text-caption text-muted-foreground">
              {asset.name}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
