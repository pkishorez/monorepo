import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { LOOPBACK, ONLY_ON_A_MAC } from './kind.js';
import type { Kind, Program } from './kind.js';

const CHROME = '156.0.8078.4';

const CHROME_SHA256: Readonly<Record<string, string>> = {
  arm64: '987d2f8499c87d21676f78178550cfcbfb1bb53786821e2cff46c5a7e99b58be',
  x64: '4e75da96830224185ddddc80012ad3732d6a29a4f92bac728c84c8e8ebd66c34',
};

const CHROME_NAME = 'Google Chrome for Testing';

const program = (): Program | string => {
  const sha256 = CHROME_SHA256[process.arch];
  if (sha256 === undefined) return ONLY_ON_A_MAC;
  const folder = `chrome-mac-${process.arch}`;
  return {
    wanted: {
      name: `chrome-${CHROME}`,
      url: `https://cdn.playwright.dev/builds/cft/${CHROME}/mac-${process.arch}/${folder}.zip`,
      sha256,
    },
    binary: join(folder, `${CHROME_NAME}.app`, 'Contents/MacOS', CHROME_NAME),
  };
};

const inspector = async (page: Page, port: number) => {
  const host = `${LOOPBACK}:${port}`;
  const session = await page.context().newCDPSession(page);
  const { targetInfo } = await session.send('Target.getTargetInfo');
  await session.detach();
  return `http://${host}/devtools/inspector.html?ws=${host}/devtools/page/${targetInfo.targetId}`;
};

export const chrome: Kind = {
  program,
  engine: 'chromium',
  device: null,
  args: (port) => [
    `--remote-debugging-port=${port}`,
    `--remote-allow-origins=http://${LOOPBACK}:${port}`,
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-default-apps',
    '--disable-sync',
  ],
  hasWheel: true,
  isShared: true,
  phoneSize: { width: 390, height: 844 },
  inspector,
};
