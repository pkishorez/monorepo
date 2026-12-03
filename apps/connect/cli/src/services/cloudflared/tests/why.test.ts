import { describe, expect, it } from 'vitest';
import { isRateLimited, keepLines, whyExited } from '../real/why.js';

const ofLog = (log: string) => {
  const lines: Array<string> = [];
  keepLines(lines, log);
  return lines;
};

describe('whyExited', () => {
  it('names a rate limit in plain words, with cloudflared its own', () => {
    const lines = ofLog(
      [
        '2026-12-03T10:48:03Z INF Thank you for trying Cloudflare Tunnel.',
        '2026-12-03T10:48:03Z INF Requesting new quick Tunnel on trycloudflare.com...',
        'quick tunnel provisioning failed with status 429: [10000] Tunnelstore request failed',
      ].join('\n'),
    );
    const why = whyExited(1, lines);
    expect(why).toMatch(
      /^cloudflared exited with 1: Cloudflare is rate-limiting/,
    );
    expect(why).toContain('status 429: [10000] Tunnelstore request failed');
    expect(isRateLimited(why)).toBe(true);
    expect(isRateLimited(whyExited(1, ofLog('ERR dial failed')))).toBe(false);
  });

  it('gives the last error line without its timestamp and level', () => {
    const lines = ofLog(
      [
        '2026-12-03T10:48:03Z INF Starting tunnel',
        '2026-12-03T10:48:04Z ERR Failed to dial a quic connection error="timeout"',
        '2026-12-03T10:48:05Z INF Retrying',
      ].join('\n'),
    );
    expect(whyExited(1, lines)).toBe(
      'cloudflared exited with 1: Failed to dial a quic connection error="timeout"',
    );
  });

  it('falls back to the last line, then to the code alone', () => {
    expect(whyExited(1, ofLog('something odd\n'))).toBe(
      'cloudflared exited with 1: something odd',
    );
    expect(whyExited(null, [])).toBe('cloudflared exited with a signal');
  });

  it('keeps only the latest lines', () => {
    const lines: Array<string> = [];
    for (let at = 0; at < 100; at++) keepLines(lines, `line ${at}\n`);
    expect(lines).toHaveLength(30);
    expect(lines.at(-1)).toBe('line 99');
  });
});
