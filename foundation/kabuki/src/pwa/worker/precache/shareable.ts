const PER_VISITOR = /(?:^|,)\s*(?:no-store|private)\s*(?:[,=]|$)/i;
const VARIES_BY_VISITOR = /(?:^|,)\s*(?:\*|cookie|authorization)\s*(?:,|$)/i;

export const isSharedResponse = (response: Response): boolean =>
  response.status === 200 &&
  !response.redirected &&
  !PER_VISITOR.test(response.headers.get('cache-control') ?? '') &&
  !VARIES_BY_VISITOR.test(response.headers.get('vary') ?? '');

export const isShareable = (request: Request, response: Response): boolean =>
  request.method === 'GET' &&
  !request.headers.has('authorization') &&
  (response.type === 'opaque' || isSharedResponse(response));
