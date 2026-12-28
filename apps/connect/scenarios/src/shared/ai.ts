import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  auth,
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client';
import type {
  OAuthClientProvider,
  OAuthDiscoveryState,
  StoredOAuthClientInformation,
  StoredOAuthTokens,
} from '@modelcontextprotocol/client';
import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';
import { button, see } from './page.ts';

const CLAUDE_CODE = 'https://claude.ai/oauth/claude-code-client-metadata';

const waitingForAnswer = async () => {
  let answered: (answer: URLSearchParams) => void;
  const answer = new Promise<URLSearchParams>((done) => {
    answered = done;
  });
  const server = createServer((request, response) => {
    const { pathname, searchParams } = new URL(
      request.url ?? '/',
      'http://127.0.0.1',
    );
    response.end('You can close this tab');
    if (pathname === '/callback') answered(searchParams);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    address: `http://127.0.0.1:${port}/callback`,
    answer,
    close: () => server.close(),
  };
};

export const connectAi = async (
  page: Page,
  cloud: Started,
  without: ReadonlyArray<string> = [],
) => {
  const serverUrl = `${cloud.address ?? ''}/mcp`;
  const callback = await waitingForAnswer();
  const state = randomUUID();
  let client: StoredOAuthClientInformation | undefined;
  let tokens: StoredOAuthTokens | undefined;
  let discovery: OAuthDiscoveryState | undefined;
  let verifier = '';
  let leaveFor = '';
  const provider: OAuthClientProvider = {
    redirectUrl: callback.address,
    clientMetadataUrl: CLAUDE_CODE,
    clientMetadata: {
      redirect_uris: [callback.address],
      token_endpoint_auth_method: 'none',
    },
    state: () => state,
    clientInformation: () => client,
    saveClientInformation: (now) => {
      client = now;
    },
    tokens: () => tokens,
    saveTokens: (now) => {
      tokens = now;
    },
    codeVerifier: () => verifier,
    saveCodeVerifier: (now) => {
      verifier = now;
    },
    discoveryState: () => discovery,
    saveDiscoveryState: (now) => {
      discovery = now;
    },
    redirectToAuthorization: ({ href }) => {
      leaveFor = href;
    },
  };

  const back = page.url();
  await auth(provider, { serverUrl });
  await page.goto(leaveFor);
  await see(page.getByText('Claude Code wants to use Connect'));
  for (const permission of without) await page.getByText(permission).click();
  await button(page, 'Allow').click();
  const answer = await callback.answer;
  callback.close();
  await auth(provider, {
    serverUrl,
    authorizationCode: answer.get('code') ?? '',
    iss: answer.get('iss') ?? '',
  });
  await page.goto(back);

  const using = async <A>(work: (ai: Client) => Promise<A>) => {
    const ai = new Client({ name: 'scenario', version: '1.0.0' });
    await ai.connect(
      new StreamableHTTPClientTransport(new URL(serverUrl), {
        authProvider: provider,
      }),
    );
    try {
      return await work(ai);
    } finally {
      await ai.close();
    }
  };
  return {
    tools: () => using(async (ai) => (await ai.listTools()).tools),
    use: (name: string, args: Record<string, unknown>) =>
      using((ai) => ai.callTool({ name, arguments: args })),
  };
};

export type Ai = Awaited<ReturnType<typeof connectAi>>;
