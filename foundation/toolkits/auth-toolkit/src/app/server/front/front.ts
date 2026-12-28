import type { Guard } from '../contract/index.js';
import { corsOf, isPreflight, preflight } from './cors.js';
import { resourcePage } from './resource-page.js';

export type Answer = (request: Request) => Promise<Response>;

export const fronted = (guard: Guard, answer: Answer): Answer => {
  const cors = corsOf(guard);
  return async (request) => {
    const allowed = cors(request);
    if (isPreflight(request)) return preflight(request, allowed);
    const given = resourcePage(guard, request) ?? (await answer(request));
    const response = new Response(given.body, given);
    const vary = response.headers.get('vary');
    for (const [name, value] of Object.entries(allowed)) {
      response.headers.set(name, value);
    }
    if (vary !== null && !/\borigin\b/i.test(vary)) {
      response.headers.set('vary', `${vary}, Origin`);
    }
    return response;
  };
};
