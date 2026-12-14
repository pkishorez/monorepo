import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { Effect } from 'effect';
import type { HostService } from '../services/host/contract/index.js';
import { useHost } from './host.js';

const LINK_SPARE = 60_000;

const ASK_AGAIN = 30_000;

interface Linked {
  readonly url: string | null;
  readonly until: number;
}

const linksCache = new Map<string, Promise<Linked>>();

const filePathOf = (computer: string, file: string): string | null => {
  const prefix = `/c/${encodeURIComponent(computer)}/files/`;
  const at = file.indexOf(prefix);
  if (at === -1) return null;
  const rest = file.slice(at + prefix.length).split(/[?#]/)[0] ?? '';
  try {
    return rest.split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
};

const fresh = (linked: Linked) => linked.until - LINK_SPARE > Date.now();

const linkOf = (
  host: HostService,
  computer: string,
  path: string,
): Promise<Linked> => {
  const key = `${computer}\n${path}`;
  const ask = () => {
    const asked = Effect.runPromise(
      host.fileLink({ computer, path }).pipe(
        Effect.map(({ url, until }): Linked => ({ url, until })),
        Effect.orElseSucceed((): Linked => ({
          url: null,
          until: Date.now() + LINK_SPARE + ASK_AGAIN,
        })),
      ),
    );
    linksCache.set(key, asked);
    return asked;
  };
  const known = linksCache.get(key);
  return known === undefined
    ? ask()
    : known.then((linked) => (fresh(linked) ? linked : ask()));
};

export type FileImageProps = Omit<ComponentProps<'img'>, 'src'> & {
  readonly computer: string;
  readonly file: string | null | undefined;
  readonly fallback?: ReactNode;
};

export function FileImage({
  computer,
  file,
  fallback = null,
  onError,
  ...props
}: FileImageProps) {
  const host = useHost();
  const path =
    file === null || file === undefined ? null : filePathOf(computer, file);
  const [shown, setShown] = useState<{
    readonly path: string;
    readonly url: string | null;
  } | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  useEffect(() => {
    if (host === null || path === null) return;
    let current = true;
    void linkOf(host, computer, path).then(({ url }) => {
      if (current) setShown({ path, url });
    });
    return () => {
      current = false;
    };
  }, [host, computer, path]);

  const url = shown !== null && shown.path === path ? shown.url : null;
  if (url === null || url === broken) return fallback;
  return (
    <img
      {...props}
      src={url}
      onError={(event) => {
        setBroken(url);
        onError?.(event);
      }}
    />
  );
}
