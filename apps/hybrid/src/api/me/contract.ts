import { Schema } from 'effect';
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from 'effect/http-api';
import { Authz } from '@kestack/auth-toolkit';

export const Person = Schema.Struct({
  name: Schema.String,
  email: Schema.String,
});

const whoami = HttpApiEndpoint.get('whoami', '/api/me', {
  success: Person,
}).pipe(Authz.required);

export class MeApi extends HttpApi.make('hybrid-me').add(
  HttpApiGroup.make('me').add(whoami),
) {}
