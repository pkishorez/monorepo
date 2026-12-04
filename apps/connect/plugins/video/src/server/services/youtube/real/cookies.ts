import type { Browser } from '../../../../contract/index.ts';

const COOKIES = /^\s*--cookies(?:-from-browser)?(?:[\s=]|$)/;

const isCookies = (line: string) => COOKIES.test(line);

export const usesCookies = (config: string): boolean =>
  config.split('\n').some(isCookies);

export const withBrowserCookies = (
  config: string,
  browser: Browser,
): string => {
  const kept = config.split('\n').filter((line) => !isCookies(line));
  while (kept.length > 0 && kept[kept.length - 1]!.trim() === '') kept.pop();
  return [...kept, `--cookies-from-browser ${browser}`, ''].join('\n');
};

export const browserFolders = (
  home: string,
  platform: string,
  env: Readonly<Record<string, string | undefined>>,
): Readonly<Record<Browser, ReadonlyArray<string>>> => {
  if (platform === 'darwin') {
    const support = `${home}/Library/Application Support`;
    return {
      brave: [`${support}/BraveSoftware/Brave-Browser`],
      chrome: [`${support}/Google/Chrome`],
      chromium: [`${support}/Chromium`],
      edge: [`${support}/Microsoft Edge`],
      firefox: [`${support}/Firefox`],
      opera: [`${support}/com.operasoftware.Opera`],
      safari: [
        `${home}/Library/Containers/com.apple.Safari`,
        `${home}/Library/Cookies/Cookies.binarycookies`,
      ],
      vivaldi: [`${support}/Vivaldi`],
      whale: [`${support}/Naver/Whale`],
    };
  }
  if (platform === 'win32') {
    const local = env['LOCALAPPDATA'] ?? `${home}/AppData/Local`;
    const roaming = env['APPDATA'] ?? `${home}/AppData/Roaming`;
    return {
      brave: [`${local}/BraveSoftware/Brave-Browser/User Data`],
      chrome: [`${local}/Google/Chrome/User Data`],
      chromium: [`${local}/Chromium/User Data`],
      edge: [`${local}/Microsoft/Edge/User Data`],
      firefox: [`${roaming}/Mozilla/Firefox`],
      opera: [`${roaming}/Opera Software/Opera Stable`],
      safari: [],
      vivaldi: [`${local}/Vivaldi/User Data`],
      whale: [`${local}/Naver/Naver Whale/User Data`],
    };
  }
  const config = env['XDG_CONFIG_HOME'] ?? `${home}/.config`;
  return {
    brave: [`${config}/BraveSoftware/Brave-Browser`],
    chrome: [`${config}/google-chrome`],
    chromium: [`${config}/chromium`],
    edge: [`${config}/microsoft-edge`],
    firefox: [`${home}/.mozilla/firefox`, `${home}/snap/firefox`],
    opera: [`${config}/opera`],
    safari: [],
    vivaldi: [`${config}/vivaldi`],
    whale: [`${config}/naver-whale`],
  };
};

export const configFiles = (
  home: string,
  env: Readonly<Record<string, string | undefined>>,
): ReadonlyArray<string> => {
  const xdg = env['XDG_CONFIG_HOME'] ?? `${home}/.config`;
  const appData = env['APPDATA'];
  return [
    `${xdg}/yt-dlp/config`,
    `${xdg}/yt-dlp/config.txt`,
    `${xdg}/yt-dlp.conf`,
    ...(appData === undefined
      ? []
      : [
          `${appData}/yt-dlp/config`,
          `${appData}/yt-dlp/config.txt`,
          `${appData}/yt-dlp.conf`,
        ]),
    `${home}/yt-dlp.conf`,
    `${home}/yt-dlp.conf.txt`,
    `${home}/.yt-dlp/config`,
    `${home}/.yt-dlp/config.txt`,
    '/etc/yt-dlp.conf',
    '/etc/yt-dlp/config',
    '/etc/yt-dlp/config.txt',
  ];
};
