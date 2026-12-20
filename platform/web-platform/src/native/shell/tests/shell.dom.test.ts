import { describe, expect, it } from 'vitest';
import { parseShellPath } from '../open-url.ts';

describe('parseShellPath', () => {
  it('accepts internal paths and open URLs while ignoring auth and external URLs', () => {
    expect(parseShellPath('/downloads')).toBe('/downloads');
    expect(parseShellPath('/live-status?tab=try#top')).toBe(
      '/live-status?tab=try#top',
    );
    expect(parseShellPath('app.kishore.hybrid://open/downloads')).toBe(
      '/downloads',
    );
    expect(parseShellPath('app.kishore.connect://open/sync?run=1#now')).toBe(
      '/sync?run=1#now',
    );
    expect(
      parseShellPath('app.kishore.hybrid://signed-in?code=abc'),
    ).toBeNull();
    expect(parseShellPath('//evil.example/phish')).toBeNull();
    expect(parseShellPath('https://evil.example/downloads')).toBeNull();
  });
});
