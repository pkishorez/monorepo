const APP_ORIGINS = [
  'capacitor://kestack-page.invalid',
  'https://kestack-page.invalid',
];

export const forApps =
  (answer: (request: Request) => Promise<Response>) =>
  async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin');
    if (origin === null || !APP_ORIGINS.includes(origin))
      return answer(request);
    const { body, status, headers } =
      request.method === 'OPTIONS'
        ? new Response(null, { status: 204 })
        : await answer(request);
    return new Response(body, {
      status,
      headers: {
        ...Object.fromEntries(headers),
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers':
          request.headers.get('access-control-request-headers') ?? '',
        'access-control-max-age': '600',
        vary: 'Origin',
      },
    });
  };
