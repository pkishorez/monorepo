export { cloudflare, serve as serveCloudflare } from './cloudflare/index.ts';
export { nitro, serve as serveNitro } from './nitro/index.ts';

export type { Handler, Host, PageCache, Platform } from './contract/index.ts';
