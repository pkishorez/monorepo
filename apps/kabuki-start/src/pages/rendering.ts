import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { about } from './shared/metadata/index.ts';

const Ran = Schema.Struct({ at: Schema.Number });

export const Client = Page.define({
  path: '/client',
  render: 'client',
  loader: Ran,
  metadata: about(
    '/dynamic/client',
    'Client',
    'A client page inside a dynamic one inside a static one.',
  ),
});

export const Dynamic = Page.define({
  path: '/dynamic',
  render: 'dynamic',
  loader: Ran,
  pages: { Client },
  metadata: about('/dynamic', 'Dynamic', 'A dynamic page inside a static one.'),
});

export const Static = Page.define({
  path: '/',
  loader: Ran,
  pages: { Dynamic },
  metadata: about(
    '/',
    'Rendering',
    'Static, dynamic and client pages, nested, each saying what drew it and when.',
  ),
});

export const ClientLive = Client.build();
export const DynamicLive = Dynamic.build({
  pages: { Client: ClientLive },
});
export const StaticLive = Static.build({
  pages: { Dynamic: DynamicLive },
});
