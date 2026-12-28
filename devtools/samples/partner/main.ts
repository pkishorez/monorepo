import { createServer } from 'node:http';
import { text } from 'node:stream/consumers';
import { apis, isApi, removeAllTodos } from './apis.ts';
import type { Api } from './apis.ts';
import { address, connection, DESCRIPTION } from './connection.ts';
import { page } from './page.ts';

interface Answer {
  readonly status?: number;
  readonly type?: string;
  readonly to?: string;
  readonly body?: string;
}

const HOME = '/';

const problems = new Map<Api, string>();

const toldOnce = (api: Api) => {
  const problem = problems.get(api) ?? null;
  problems.delete(api);
  return problem;
};

const trying = async (api: Api, work: () => Promise<void>): Promise<Answer> => {
  try {
    await work();
  } catch (error) {
    problems.set(api, error instanceof Error ? error.message : String(error));
  }
  return { status: 303, to: HOME };
};

const home = async (): Promise<Answer> => ({
  type: 'text/html; charset=utf-8',
  body: page(
    await Promise.all(
      Object.entries(apis).map(async ([id, { name, read }]) => {
        const api = id as Api;
        const { isConnected, allowed } = connection(api);
        const seen = { api, name, problem: toldOnce(api) };
        if (!isConnected()) return { ...seen, connected: null };
        try {
          return {
            ...seen,
            connected: { allowed: allowed(), ...(await read()) },
          };
        } catch (error) {
          return {
            ...seen,
            problem: error instanceof Error ? error.message : String(error),
            connected: isConnected()
              ? { allowed: allowed(), items: [], tools: null }
              : null,
          };
        }
      }),
    ),
  ),
});

const answer = async (
  method: string,
  url: URL,
  form: URLSearchParams,
): Promise<Answer> => {
  const asked = `${method} ${url.pathname}`;
  if (asked === `GET ${HOME}`) return home();
  if (asked === `GET ${new URL(DESCRIPTION.client_id).pathname}`)
    return {
      type: 'application/json',
      body: JSON.stringify(DESCRIPTION),
    };

  if (asked === 'POST /remove-all') return trying('todos', removeAllTodos);

  const [verb, name = ''] = url.pathname.slice(1).split('/');
  if (!isApi(name)) return { status: 404, body: 'Nothing here' };
  const { connect, finish, renew } = connection(name);
  switch (`${method} ${verb}`) {
    case 'POST connect': {
      const to = await connect();
      return { status: 303, to: to ?? HOME };
    }
    case 'GET callback':
      return trying(name, () => finish(url.searchParams));
    case 'POST renew':
      return trying(name, renew);
    case 'POST add':
      return trying(name, () => apis[name].add(form.get('text') ?? ''));
    default:
      return { status: 404, body: 'Nothing here' };
  }
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? HOME, address);
  const form = new URLSearchParams(
    request.method === 'POST' ? await text(request) : '',
  );
  const { status, type, to, body } = await answer(
    request.method ?? 'GET',
    url,
    form,
  ).catch((error: unknown): Answer => ({ status: 500, body: String(error) }));
  response.writeHead(status ?? 200, {
    ...(type !== undefined && { 'content-type': type }),
    ...(to !== undefined && { location: to }),
  });
  response.end(body);
}).listen(Number(process.env['PORT']), '127.0.0.1');
