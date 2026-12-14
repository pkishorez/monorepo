import { reads } from './answers.js';

export const RELEASES_PATH = '/releases/';

export type HubFile = (
  path: string,
  request: Request,
) => Promise<Response | null>;

export const releasesOver =
  (file: HubFile) =>
  async (request: Request): Promise<Response> => {
    if (!reads(request.method))
      return new Response('Not found', { status: 404 });
    const path = new URL(request.url).pathname.replace(/\/+$/, '').slice(1);
    return (
      (await file(path, request)) ?? new Response('Not found', { status: 404 })
    );
  };
