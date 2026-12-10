import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { TOKEN_NAME_MAX } from '@kestack/connect-protocol/hub';
import { Cloud } from '../../../../../../../../../services/cloud/contract/index.ts';

export const Token = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
});
export type Token = typeof Token.Type;

export const Created = Schema.Struct({ ...Token.fields, token: Schema.String });
export type Created = typeof Created.Type;

const Tokens = Schema.Array(Token);

export const McpShape = Actor.define('Mcp', {
  description:
    'How Claude reaches the Account’s apps: the one MCP address, and the MCP Tokens that sign a client in, each shown once when made',
  requires: [Cloud],
  input: Schema.Struct({ account: Schema.String }),
  model: { account: Schema.String, url: Schema.NullOr(Schema.String) },
  state: {
    Loading: {},
    Unreachable: { reason: Schema.String },
    Listed: {
      tokens: Tokens,
      creating: Schema.Boolean,
      failed: Schema.NullOr(Schema.String),
      shown: Schema.NullOr(Created),
      revoking: Schema.Array(Schema.String),
    },
  },
  message: {
    UrlFound: { url: Schema.String },
    TokensListed: { tokens: Tokens },
    TokensUnreachable: { reason: Schema.String },
    RetryChosen: Schema.Struct({}).annotate({
      description: 'Ask Cloud for the MCP Tokens again',
    }),
    CreateChosen: Schema.Struct({
      name: Schema.String.check(Schema.isMaxLength(TOKEN_NAME_MAX)),
    }).annotate({
      description:
        'Make an MCP Token called name; its secret is shown once, until put away',
    }),
    TokenCreated: { created: Created, tokens: Tokens },
    CreateFailed: { reason: Schema.String },
    TokenPutAway: Schema.Struct({}).annotate({
      description: 'Hide the secret of the Token just made, for good',
    }),
    RevokeChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Revoke an MCP Token by its id: any client signed in with it stops working',
    }),
    RevokeEnded: {
      id: Schema.String,
      reason: Schema.NullOr(Schema.String),
      tokens: Schema.NullOr(Tokens),
    },
  },
});
