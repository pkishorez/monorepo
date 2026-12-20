import { ShareMenu } from 'electron';
import { desktopPlugin } from '@kestack/desktop-platform';
import {
  PLUGIN_NAME,
  type ShareOptions,
  type SharePlugin,
} from '../contract/index.ts';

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
