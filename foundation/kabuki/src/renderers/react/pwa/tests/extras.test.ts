import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  useDisplayMode,
  useInstall,
  useOnline,
  useStoragePersistence,
} from '../public.ts';

const ssr = (component: () => ReturnType<typeof createElement> | string) =>
  renderToString(createElement(component));

describe('extras during SSR', () => {
  it('hooks render the documented defaults without touching window', () => {
    const Probe = () =>
      JSON.stringify({
        install: useInstall().state._tag,
        online: useOnline(),
        mode: useDisplayMode(),
        persisted: useStoragePersistence().persisted,
      });
    expect(JSON.parse(ssr(Probe).replaceAll('&quot;', '"'))).toEqual({
      install: 'Unsupported',
      online: true,
      mode: 'browser',
      persisted: null,
    });
  });
});
