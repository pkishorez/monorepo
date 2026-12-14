import { Effect } from 'effect';
import {
  type FileToSave,
  HostRefused,
  isOutsideLink,
  SAVE_FILE_MAX,
} from '@kestack/connect-host-contract';
import { HUB_ORIGINS_ON_PHONE } from '@kestack/connect-plugin-contract/shared';

const LINK_KEPT = 60_000;

const refused = (why: string) => Effect.fail(new HostRefused({ why }));

const isConnect = (url: string, connect: string) => {
  const { origin } = new URL(url);
  return (
    origin === new URL(connect).origin ||
    HUB_ORIGINS_ON_PHONE.some((hub) => hub === origin) ||
    (typeof location !== 'undefined' && origin === location.origin)
  );
};

export const openOutside = (
  url: string,
  connect: string,
): Effect.Effect<void, HostRefused> => {
  if (!isOutsideLink(url))
    return refused('Only an http or https link opens outside the app');
  if (isConnect(url, connect))
    return refused('A page cannot open a link to Connect itself');
  if (typeof window === 'undefined')
    return refused('There is no window here to open the link in');
  return Effect.sync(() => {
    window.open(url, '_blank', 'noopener,noreferrer');
  });
};

const fileOf = ({ name, type, bytes }: FileToSave) =>
  new File([new Uint8Array(bytes)], name, { type });

const unsavable = (file: FileToSave) =>
  file.bytes.byteLength > SAVE_FILE_MAX ||
  file.name.includes('/') ||
  file.name.includes('\\');

export const downloadHere = (
  file: FileToSave,
): Effect.Effect<void, HostRefused> => {
  if (unsavable(file)) return refused('This file cannot be saved');
  if (typeof document === 'undefined')
    return refused('There is no page here to save the file from');
  return Effect.sync(() => {
    const url = URL.createObjectURL(fileOf(file));
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.rel = 'noopener';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), LINK_KEPT);
  });
};

const isCancelled = (cause: unknown) =>
  cause instanceof DOMException && cause.name === 'AbortError';

export const shareOrDownload = (
  file: FileToSave,
): Effect.Effect<void, HostRefused> => {
  if (unsavable(file)) return refused('This file cannot be saved');
  const shared = { files: [fileOf(file)], title: file.name };
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    !navigator.canShare(shared)
  )
    return downloadHere(file);
  return Effect.tryPromise({
    try: () => navigator.share(shared),
    catch: (cause) => cause,
  }).pipe(
    Effect.catch((cause) =>
      isCancelled(cause)
        ? Effect.void
        : refused(
            `The file could not be shared: ${cause instanceof Error ? cause.message : String(cause)}`,
          ),
    ),
  );
};
