import { EXPECT_USER } from '../../guard/index.js';

type Headers = Readonly<Record<string, string>>;

const FROM_THE_CALL = ['authorization', EXPECT_USER];

export const requestOf = (headers: Headers, carrier: Headers = headers) => {
  const request = new Request('http://auth.local', {
    headers: Object.entries(carrier),
  });
  for (const name of FROM_THE_CALL) {
    const value = headers[name];
    if (value !== undefined) request.headers.set(name, value);
  }
  return request;
};

export const credentialOf = (request: Request) =>
  request.headers.get('authorization') ?? request.headers.get('cookie') ?? '';
