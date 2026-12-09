export const servePage = (
  _request: Request,
  _env: unknown,
): Promise<Response> =>
  Promise.resolve(new Response('Not found', { status: 404 }));
