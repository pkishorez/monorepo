export const ask = async (
  answer: (request: Request) => Promise<Response>,
  tag: string,
  {
    http = {},
    call = {},
  }: {
    readonly http?: Record<string, string>;
    readonly call?: Record<string, string>;
  } = {},
): Promise<unknown> => {
  const response = await answer(
    new Request('https://api.example.com/rpc', {
      method: 'POST',
      headers: http,
      body: `${JSON.stringify({
        _tag: 'Request',
        id: '1',
        tag,
        payload: null,
        headers: Object.entries(call),
      })}\n`,
    }),
  );
  return outcomeOf(await response.text());
};

export const outcomeOf = (body: string): unknown => {
  const [message] = body
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const { exit } = message ?? {};
  if (exit?._tag === 'Success') return exit.value ?? 'ok';
  const failure = exit?.cause?.[0]?.error;
  if (failure === undefined) return body;
  return failure._tag === 'Forbidden'
    ? `Forbidden: ${failure.reason}`
    : failure._tag;
};
