import { Option, Schema } from 'effect';

const AUTH = 'https://api.openai.com/auth';

const PROFILE = 'https://api.openai.com/profile';

const Claims = Schema.Struct({
  [AUTH]: Schema.optionalKey(
    Schema.Struct({ chatgpt_plan_type: Schema.optionalKey(Schema.String) }),
  ),
  [PROFILE]: Schema.optionalKey(
    Schema.Struct({ email: Schema.optionalKey(Schema.String) }),
  ),
  email: Schema.optionalKey(Schema.String),
});

const read = Schema.decodeUnknownOption(Schema.fromJsonString(Claims));

export const saidIn = (token: string) => {
  const claims = Option.getOrUndefined(
    read(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()),
  );
  return {
    email: claims?.[PROFILE]?.email ?? claims?.email ?? null,
    plan: claims?.[AUTH]?.chatgpt_plan_type ?? null,
  };
};
