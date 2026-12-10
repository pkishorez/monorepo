import { connectHost, pageOfHost } from '@kestack/connect-protocol/forward';
import {
  PAGE_HEADER,
  PAGE_PREFIX,
} from '../src/server/rpc/reach/contract/index.ts';

const HOP_BY_HOP = ['host', 'cf-connecting-ip', 'x-forwarded-host'];

export default {
  fetch: (request: Request): Promise<Response> | Response => {
    const url = new URL(request.url);
    const page = pageOfHost(url.hostname);
    if (page === null)
      return new Response('Not a Plugin page', { status: 404 });
    const headers = new Headers(request.headers);
    for (const name of HOP_BY_HOP) headers.delete(name);
    headers.set(PAGE_HEADER, url.hostname);
    const target = `https://${connectHost(page)}${PAGE_PREFIX}${url.pathname}${url.search}`;
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
    });
  },
};
