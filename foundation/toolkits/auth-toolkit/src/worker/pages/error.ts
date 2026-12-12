import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { Api, PageData } from './api/index.ts';
import { titled } from './metadata.ts';
import { followPageAccounts } from './shown.ts';

export const ErrorPage = Page.define({
  path: '/error',
  query: {
    error: Schema.optionalKey(Schema.String),
    error_description: Schema.optionalKey(Schema.String),
    return_to: Schema.optionalKey(Schema.String),
  },
  render: 'dynamic',
  loader: PageData,
  metadata: (_, data) => titled("Sign-in didn't finish")(data),
  requires: [Api],
});

export const ErrorPageLive = ErrorPage.build({
  workers: {
    accounts: {
      run: (self) => followPageAccounts(self),
    },
  },
});
