import { type ComponentProps, useCallback } from 'react';
import { Effect } from 'effect';
import type { HostService } from '../services/host/contract/index.js';
import { useHost } from './host.js';

export type LinkProps = Omit<ComponentProps<'a'>, 'href' | 'target'> & {
  readonly href: string;
};

export function Link({ href, onClick, rel, ...props }: LinkProps) {
  const host = useHost();
  return (
    <a
      {...props}
      href={href}
      target="_blank"
      rel={rel ?? 'noopener noreferrer'}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || host === null) return;
        event.preventDefault();
        Effect.runFork(asked(host.openLink(href), `open ${href}`));
      }}
    />
  );
}

export interface FileMade {
  readonly name: string;
  readonly data: string | Uint8Array;
  readonly type?: string;
}

const TEXT = 'text/plain;charset=utf-8';

const BYTES = 'application/octet-stream';

const asked = <E,>(effect: Effect.Effect<void, E>, what: string) =>
  effect.pipe(
    Effect.catch((error) =>
      Effect.logWarning(`Connect would not ${what}`, error),
    ),
  );

const NAME_MAX = 200;

const tidyName = (name: string) => {
  const clean = Array.from(name, (letter) =>
    letter < ' ' || letter === '\u007f' || letter === '/' || letter === '\\'
      ? '-'
      : letter,
  )
    .join('')
    .trim();
  if (clean === '' || clean === '.' || clean === '..') return 'file';
  if (clean.length <= NAME_MAX) return clean;
  const ending = /\.[^.]{1,10}$/.exec(clean)?.[0] ?? '';
  return clean.slice(0, NAME_MAX - ending.length) + ending;
};

const toSave = ({ name, data, type }: FileMade) =>
  typeof data === 'string'
    ? {
        name: tidyName(name),
        type: type ?? TEXT,
        bytes: new TextEncoder().encode(data),
      }
    : { name: tidyName(name), type: type ?? BYTES, bytes: data };

const savedInPage = (file: ReturnType<typeof toSave>) => {
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(file.bytes)], { type: file.type }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

const saveFileWith = (host: HostService | null, made: FileMade) => {
  const file = toSave(made);
  if (host === null) savedInPage(file);
  else Effect.runFork(asked(host.saveFile(file), `save ${file.name}`));
};

export const useSaveFile = (): ((file: FileMade) => void) => {
  const host = useHost();
  return useCallback((file: FileMade) => saveFileWith(host, file), [host]);
};
