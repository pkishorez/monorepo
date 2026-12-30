import { Schema } from 'effect';
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
} from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';
import { PATH } from './contract.ts';

const Calls = Schema.String.pipe(
  HttpApiSchema.asText({ contentType: 'application/ndjson' }),
);

export const CallsForConnectUi = HttpApi.make('CallsForConnectUi').add(
  HttpApiGroup.make('cloud').add(
    HttpApiEndpoint.post('ask', PATH, {
      payload: Calls,
      success: Calls,
    }).pipe(Authz.required),
  ),
);
