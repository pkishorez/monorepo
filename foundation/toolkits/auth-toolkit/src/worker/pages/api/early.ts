import { AUTH_PAGES, PAGES_API_PATH } from '../../../shared/index.ts';
import type { PageName } from './api.ts';

const EARLY = '__authEarlyRead';

export const PAGE_REQUEST = {
  credentials: 'same-origin',
  cache: 'no-store',
  headers: { accept: 'application/json' },
} as const satisfies RequestInit;

const pageAt: Readonly<Record<string, PageName>> = {
  '/': 'home',
  [AUTH_PAGES.login]: 'login',
  [AUTH_PAGES.consent]: 'consent',
  [AUTH_PAGES.device]: 'device',
  [AUTH_PAGES.error]: 'error',
};

const WHOLE_SEARCH: ReadonlyArray<PageName> = ['login', 'consent'];

export const earlyReadScript = (
  fields: Partial<Record<PageName, ReadonlyArray<string>>>,
) =>
  `(function(k,b,p,f,w,i){var n=p[location.pathname];if(!n)return;var a=new URLSearchParams(location.search),o=new URLSearchParams();(f[n]||[]).forEach(function(x){var v=a.get(x);if(v!==null)o.set(x,v)});var s=w.indexOf(n)>=0?location.search.slice(1):o.toString(),u=b+'/'+n+(s?'?'+s:''),r=fetch(u,i);r.catch(function(){});window[k]={url:u,response:r}})(${[
    EARLY,
    PAGES_API_PATH,
    pageAt,
    fields,
    WHOLE_SEARCH,
    PAGE_REQUEST,
  ]
    .map((value) => JSON.stringify(value).replace(/</g, '\\u003c'))
    .join(',')})`;

interface EarlyRead {
  readonly url: string;
  readonly response: Promise<Response>;
}

export const takeEarlyRead = (url: string): Promise<Response> | undefined => {
  if (typeof window === 'undefined') return undefined;
  const held = window as unknown as Record<string, EarlyRead | undefined>;
  const early = held[EARLY];
  if (!early) return undefined;
  delete held[EARLY];
  return early.url === url ? early.response : undefined;
};
