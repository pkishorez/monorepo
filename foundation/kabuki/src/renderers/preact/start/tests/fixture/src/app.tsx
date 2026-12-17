/* @jsxImportSource preact */
import { App } from '../../../../tests/routed.tsx';
import { Start } from '../../../public.ts';
import type { DocumentProps } from '../../../types.ts';

const Document = ({ children }: DocumentProps) => (
  <html lang="en" class="fixture">
    <head>
      <Start.Head viewport="width=device-width" />
      <link rel="icon" href="/favicon.svg" />
    </head>
    <body>
      {children}
      <Start.Scripts />
    </body>
  </html>
);

export default Start.app({
  routed: App,
  name: 'fixture',
  document: Document,
  loading: <p class="splash">Loading…</p>,
});
