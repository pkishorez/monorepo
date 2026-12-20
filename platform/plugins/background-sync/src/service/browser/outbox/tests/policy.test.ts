import { describe, expect, it } from 'vitest';
import {
  backoff,
  classify,
  MAX_ATTEMPTS,
  settle,
  type Stored,
} from '../policy.ts';

const job: Stored = {
  id: 'a',
  url: 'https://api.test/a',
  method: 'POST',
  headers: {},
  body: null,
  state: 'sending',
  attempts: 0,
  status: null,
  error: null,
  createdAt: 0,
  sentAt: null,
  nextAt: 0,
};

describe('classify', () => {
  it.each([
    [200, 'sent'],
    [201, 'sent'],
    [204, 'sent'],
    [299, 'sent'],
    [null, 'retry'],
    [408, 'retry'],
    [429, 'retry'],
    [500, 'retry'],
    [503, 'retry'],
    [599, 'retry'],
    [304, 'failed'],
    [400, 'failed'],
    [401, 'failed'],
    [404, 'failed'],
    [409, 'failed'],
    [422, 'failed'],
  ] as const)('%s is %s', (status, kind) => {
    expect(classify(status)).toBe(kind);
  });
});

describe('backoff', () => {
  it('doubles from 1s and stops at 5 minutes', () => {
    expect([1, 2, 3, 4, 5, 9, 10, 20].map(backoff)).toEqual([
      1_000, 2_000, 4_000, 8_000, 16_000, 256_000, 300_000, 300_000,
    ]);
  });
});

describe('settle', () => {
  it('marks a 2xx sent, with the time and status', () => {
    expect(settle(job, { status: 201 }, 50)).toMatchObject({
      state: 'sent',
      attempts: 1,
      status: 201,
      sentAt: 50,
      error: null,
    });
  });

  it('keeps a 503 pending and pushes the next try back', () => {
    expect(settle({ ...job, attempts: 2 }, { status: 503 }, 50)).toMatchObject({
      state: 'pending',
      attempts: 3,
      status: 503,
      error: 'HTTP 503',
      nextAt: 50 + 4_000,
    });
  });

  it('keeps a network error pending with its message', () => {
    expect(
      settle(job, { status: null, error: 'Failed to fetch' }, 0),
    ).toMatchObject({
      state: 'pending',
      status: null,
      error: 'Failed to fetch',
    });
  });

  it('fails a 400 at once', () => {
    expect(settle(job, { status: 400 }, 0)).toMatchObject({
      state: 'failed',
      attempts: 1,
      status: 400,
    });
  });

  it('fails a retryable job on its tenth attempt', () => {
    const ninth = { ...job, attempts: MAX_ATTEMPTS - 2 };
    expect(settle(ninth, { status: 503 }, 0).state).toBe('pending');
    const tenth = { ...job, attempts: MAX_ATTEMPTS - 1 };
    expect(settle(tenth, { status: 503 }, 0)).toMatchObject({
      state: 'failed',
      attempts: MAX_ATTEMPTS,
    });
  });
});
