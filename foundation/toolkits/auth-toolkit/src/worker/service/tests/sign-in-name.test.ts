import { describe, expect, it } from 'vitest';
import { signInName } from '../browser/sign-in-name.js';

describe('signInName', () => {
  it('names a browser by its make and system', () => {
    for (const [agent, name] of [
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
        'Chrome on macOS',
      ],
      [
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
        'Safari on macOS',
      ],
      [
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        'Safari on iOS',
      ],
      [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0',
        'Edge on Windows',
      ],
      [
        'Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0',
        'Firefox on Linux',
      ],
      [
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
        'Chrome on Android',
      ],
    ] as const)
      expect(signInName(agent), agent).toEqual({ name, kind: 'browser' });
  });

  it('names a Device by its app and computer', () => {
    for (const [agent, name] of [
      ['acme-cli/1.4.0 (laptop)', 'acme-cli on laptop'],
      ['acme-cli/1.4.0 (Ada’s MacBook Pro)', 'acme-cli on Ada’s MacBook Pro'],
      ['acme-cli/1.4.0', 'acme-cli'],
    ] as const)
      expect(signInName(agent), agent).toEqual({ name, kind: 'device' });
  });

  it('falls back for anything else', () => {
    for (const agent of [null, undefined, '', '   ', 'something odd'])
      expect(signInName(agent), JSON.stringify(agent)).toEqual({
        name: 'Unknown device',
        kind: 'unknown',
      });
  });
});
