import { Schema } from 'effect';
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';
import { ownerOnly } from '../shared/access/index.ts';

export class HelloApi extends HttpApi.make('hello').add(
  HttpApiGroup.make('greetings')
    .add(HttpApiEndpoint.get('public', '/public', { success: Schema.String }))
    .add(
      HttpApiEndpoint.get('authenticated', '/authenticated', {
        success: Schema.String,
      }).pipe(Authz.required),
    )
    .add(
      HttpApiEndpoint.get('authorized', '/authorized', {
        success: Schema.String,
      }).pipe(ownerOnly),
    ),
) {}
