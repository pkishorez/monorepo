import { Schema } from 'effect';

export const Brand = Schema.Struct({
  name: Schema.String,
  logo: Schema.NullOr(Schema.String),
  accent: Schema.NullOr(Schema.String),
});
export type Brand = typeof Brand.Type;

export const Theme = Schema.Literals(['light', 'dark']);
export type Theme = typeof Theme.Type;

export const PagesData = Schema.Struct({
  brand: Brand,
  maxAccounts: Schema.Number,
  cookieDomain: Schema.String,
  origin: Schema.String,
  scopes: Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  theme: Schema.NullOr(Theme),
});
export type PagesData = typeof PagesData.Type;

export const Account = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type Account = typeof Account.Type;

export const SignIn = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  kind: Schema.Literals(['browser', 'device', 'unknown']),
  app: Schema.NullOr(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      kind: Schema.Literals(['cli', 'native']),
    }),
  ),
  note: Schema.NullOr(Schema.String),
  current: Schema.Boolean,
  createdAt: Schema.String,
  lastActiveAt: Schema.String,
  expiresAt: Schema.String,
});
export type SignIn = typeof SignIn.Type;

export const Scope = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
});
export type Scope = typeof Scope.Type;

export const AskedScope = Schema.Struct({
  ...Scope.fields,
  optional: Schema.Boolean,
});
export type AskedScope = typeof AskedScope.Type;

export const Client = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.NullOr(Schema.String),
  uri: Schema.NullOr(Schema.String),
});
export type Client = typeof Client.Type;

export const Connection = Schema.Struct({
  id: Schema.String,
  api: Schema.NullOr(Schema.String),
  scopes: Schema.Array(Scope),
  note: Schema.NullOr(Schema.String),
  allowedAt: Schema.String,
});
export type Connection = typeof Connection.Type;

export const Grant = Schema.Struct({
  id: Schema.String,
  client: Client,
  connections: Schema.Array(Connection),
});
export type Grant = typeof Grant.Type;

export interface AccountList {
  readonly active: string | null;
  readonly accounts: ReadonlyArray<Account>;
}

export interface DeviceRequest {
  readonly userCode: string;
  readonly status: string;
  readonly app: string | null;
}

export const Accounts = Schema.Struct({
  active: Schema.NullOr(Schema.String),
  list: Schema.Array(Account),
});
export type Accounts = typeof Accounts.Type;

export const PageData = Schema.Struct({
  ...PagesData.fields,
  accounts: Accounts,
});
export type PageData = typeof PageData.Type;

export const HomeData = Schema.Struct({
  ...PageData.fields,
  signIns: Schema.Array(SignIn),
  grants: Schema.Array(Grant),
});
export type HomeData = typeof HomeData.Type;

export const LoginData = Schema.Struct({
  ...PageData.fields,
  continuing: Schema.NullOr(Schema.String),
});
export type LoginData = typeof LoginData.Type;

export const DeviceLookup = Schema.TaggedUnion({
  Found: {
    userCode: Schema.String,
    status: Schema.String,
    app: Schema.NullOr(Schema.String),
  },
  Failed: { code: Schema.String, message: Schema.String },
});
export type DeviceLookup = typeof DeviceLookup.Type;

export const DeviceData = Schema.Struct({
  ...PageData.fields,
  lookup: Schema.NullOr(DeviceLookup),
});
export type DeviceData = typeof DeviceData.Type;

export const ConsentLookup = Schema.TaggedUnion({
  Found: {
    client: Client,
    api: Schema.NullOr(Schema.String),
    scopes: Schema.Array(AskedScope),
    query: Schema.String,
  },
  Invalid: { message: Schema.String },
});
export type ConsentLookup = typeof ConsentLookup.Type;

export const ConsentData = Schema.Struct({
  ...PageData.fields,
  request: ConsentLookup,
});
export type ConsentData = typeof ConsentData.Type;

export const Answer = <D extends Schema.Top>(data: D) =>
  Schema.TaggedUnion({
    Ready: { data },
    Redirect: { to: Schema.String },
  });
