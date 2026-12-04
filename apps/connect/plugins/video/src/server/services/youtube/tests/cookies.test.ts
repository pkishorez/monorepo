import { describe, expect, it } from 'vitest';
import {
  browserFolders,
  configFiles,
  usesCookies,
  withBrowserCookies,
} from '../real/cookies.ts';

describe("yt-dlp's cookies", () => {
  it('sees --cookies-from-browser or --cookies on a line of their own', () => {
    expect(usesCookies('--cookies-from-browser chrome\n')).toBe(true);
    expect(usesCookies('-f best\n  --cookies cookies.txt\n')).toBe(true);
    expect(usesCookies('--cookies=cookies.txt')).toBe(true);
    expect(usesCookies('-f best\n# --cookies-from-browser chrome\n')).toBe(
      false,
    );
    expect(usesCookies('')).toBe(false);
  });

  it('writes one --cookies-from-browser line, keeping the rest', () => {
    expect(withBrowserCookies('', 'firefox')).toBe(
      '--cookies-from-browser firefox\n',
    );
    expect(
      withBrowserCookies(
        '-f best\n--cookies-from-browser chrome\n--no-mtime\n\n',
        'safari',
      ),
    ).toBe('-f best\n--no-mtime\n--cookies-from-browser safari\n');
  });

  it("looks where yt-dlp looks, the user's own config first", () => {
    const files = configFiles('/home/ada', {});
    expect(files[0]).toBe('/home/ada/.config/yt-dlp/config');
    expect(files).toContain('/home/ada/yt-dlp.conf');
    expect(files.at(-1)).toBe('/etc/yt-dlp/config.txt');
    expect(configFiles('/home/ada', { XDG_CONFIG_HOME: '/x' })[0]).toBe(
      '/x/yt-dlp/config',
    );
  });

  it('knows where each browser keeps its profile, per platform', () => {
    expect(browserFolders('/Users/ada', 'darwin', {}).chrome).toEqual([
      '/Users/ada/Library/Application Support/Google/Chrome',
    ]);
    expect(browserFolders('/home/ada', 'linux', {}).safari).toEqual([]);
    expect(browserFolders('/home/ada', 'linux', {}).firefox).toContain(
      '/home/ada/.mozilla/firefox',
    );
  });
});
