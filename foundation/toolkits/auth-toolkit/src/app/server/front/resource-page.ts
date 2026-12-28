import {
  authWorkerIssuer,
  resourcePageUrl,
  SHARED_PERMISSIONS,
} from '../../../shared/index.js';
import { permissionList } from '../../guard/index.js';
import type { Guard } from '../contract/index.js';

const pathOf = (url: string) => new URL(url).pathname;

export const resourcePage = (
  { name, address, authWorker, callers }: Guard,
  request: Request,
): Response | null => {
  if (request.method !== 'GET') return null;
  const { pathname } = new URL(request.url);
  if (
    pathname !== pathOf(resourcePageUrl(address)) &&
    pathname !== pathOf(resourcePageUrl(new URL(address).origin))
  )
    return null;
  if (callers.thirdParties === 'none')
    return Response.json({ error: 'not_shared' }, { status: 404 });
  const permissions = permissionList(callers.thirdParties);
  return Response.json(
    {
      resource: address,
      resource_name: name,
      authorization_servers: [authWorkerIssuer(authWorker)],
      bearer_methods_supported: ['header'],
      scopes_supported: permissions.map((permission) => permission.name),
      [SHARED_PERMISSIONS]: permissions.map((permission) => ({
        name: permission.name,
        words: permission.words,
      })),
    },
    { headers: { 'cache-control': 'public, max-age=300' } },
  );
};

export const challengeOf = (
  { address }: Guard,
  {
    status,
    permissions,
  }: {
    readonly status: number;
    readonly permissions: ReadonlyArray<string>;
  },
): string =>
  `Bearer ${[
    ...(status === 403 ? ['error="insufficient_scope"'] : []),
    ...(permissions.length > 0 ? [`scope="${permissions.join(' ')}"`] : []),
    `resource_metadata="${resourcePageUrl(address)}"`,
  ].join(', ')}`;
