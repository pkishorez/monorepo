import { describe, expect, it } from 'vitest';

import { requestOf } from '../request.js';

describe('the request a call stands for', () => {
  it("reads the cookie and the website from what the browser sent, never from the call's own headers", () => {
    const { headers } = requestOf(
      {
        origin: 'https://app.example.com',
        cookie: 'session=forged',
        'sec-fetch-site': 'same-origin',
        authorization: 'Bearer abc',
        'expect-user': 'ada',
      },
      { origin: 'https://evil.example.com', cookie: 'session=real' },
    );
    expect(Object.fromEntries(headers)).toEqual({
      origin: 'https://evil.example.com',
      cookie: 'session=real',
      authorization: 'Bearer abc',
      'expect-user': 'ada',
    });
  });
});
