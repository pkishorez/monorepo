import { createContext, use } from 'react';
import type { SavedSnapshot } from '../../../core/index.ts';
import type { AppRuntime } from '../../../react/index.ts';
import type { Assets, Script } from '../../contract/index.ts';
import type { Tag } from '../../../routing/index.ts';

export interface Drawing {
  readonly at: number;
  readonly build: string | undefined;
}

export interface Page {
  readonly entry: Assets;
  readonly head: ReadonlyArray<Script>;
  readonly saved?: SavedSnapshot;
  readonly drawn: Drawing;
  readonly scroll?: string;
  readonly data?: string;
}

export interface Drawn {
  readonly page: Page;
  readonly json: string;
  readonly metadata?: {
    readonly title: string | undefined;
    readonly tags: ReadonlyArray<Tag>;
  };
}

export const ID = 'kabuki-start';

export const PageContext = createContext<Drawn | undefined>(undefined);

export const RuntimeContext = createContext<(() => AppRuntime) | undefined>(
  undefined,
);

export const usePage = (what: string): Drawn => {
  const drawn = use(PageContext);
  if (!drawn)
    throw new Error(
      `[@kestack/kabuki/start] ${what} is drawn outside Start: only the Document Start serves can draw it`,
    );
  return drawn;
};

export const serialize = (page: Page): Omit<Drawn, 'metadata'> => ({
  page,
  json: JSON.stringify(page)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029'),
});

export const readPage = (document: Document): Drawn => {
  const json = document.getElementById(ID)?.textContent;
  if (!json)
    throw new Error(
      `[@kestack/kabuki/start] this page holds no #${ID} script: was it drawn by Start, with <Start.Scripts /> in its Document?`,
    );
  return { page: JSON.parse(json) as Page, json };
};
