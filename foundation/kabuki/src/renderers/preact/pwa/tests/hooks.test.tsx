/* @jsxImportSource preact */
import { renderToString } from 'preact-render-to-string';
import { expect, it } from 'vitest';
import {
  useDisplayMode,
  useInstall,
  useOnline,
  usePwa,
  useStoragePersistence,
} from '../public.ts';

it('each hook has its default on a server', () => {
  const read: Array<unknown> = [];
  const Probe = () => {
    read.push(
      usePwa().status._tag,
      useInstall().state._tag,
      useOnline(),
      useDisplayMode(),
      useStoragePersistence().persisted,
    );
    return null;
  };
  renderToString(<Probe />);
  expect(read).toEqual(['Unsupported', 'Unsupported', true, 'browser', null]);
});
