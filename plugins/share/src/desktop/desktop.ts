import { ShareMenu } from 'electron';
import { desktopPlugin } from '@kestack/desktop-shell';
import {
  PLUGIN_NAME,
  type ShareOptions,
  type SharePlugin,
} from '../contract/index.ts';

/*
 * The desktop version, on macOS only: the system's share menu (Mail,
 * Messages, AirDrop, Notes…), opened where the pointer is. The menu does
 * not say whether the person shared or closed it, so `share` succeeds when
 * it closes either way. Windows and Linux have no such menu, so the shell
 * never makes this there, and the page offers copying instead.
 */

/** What the share menu shares: the words, and the link apart, so apps that take a link get one. */
export const sharingItem = ({ title, text, url }: ShareOptions) => {
  const texts = [title, text].filter(
    (each): each is string => each !== undefined && each !== '',
  );
  return {
    ...(texts.length > 0 ? { texts: [texts.join('\n')] } : {}),
    ...(url !== undefined && url !== '' ? { urls: [url] } : {}),
  };
};

export default desktopPlugin<SharePlugin>(
  PLUGIN_NAME,
  () => ({
    canShare: () => Promise.resolve({ value: true }),
    share: (options: ShareOptions) =>
      new Promise<{ activityType?: string }>((resolve) => {
        new ShareMenu(sharingItem(options)).popup({
          callback: () => resolve({}),
        });
      }),
  }),
  { os: ['macos'] },
);
