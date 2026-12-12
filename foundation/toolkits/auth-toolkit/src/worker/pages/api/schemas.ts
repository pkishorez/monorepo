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

export interface PagesEnv {
  readonly brand: {
    readonly name: string;
    readonly logo?: string | undefined;
    readonly accent?: string | undefined;
  };
  readonly maxAccounts: number;
  readonly cookieDomain: string;
  readonly origin: string;
  readonly oauth?:
    | { readonly scopes: Readonly<Record<string, string>> }
    | undefined;
  readonly theme?: Theme | undefined;
  readonly reads: {
    readonly accounts: (request: Request) => Promise<AccountList>;
    readonly signIns: (request: Request) => Promise<ReadonlyArray<SignIn>>;
    readonly grants: (request: Request) => Promise<ReadonlyArray<Grant>>;
    readonly deviceRequest: (userCode: string) => Promise<DeviceRequest>;
    readonly consentRequest: (search: string) => Promise<ConsentRequest>;
  };
}

export const pagesData = (env: PagesEnv): PagesData => ({
  brand: {
    name: env.brand.name,
    logo: env.brand.logo ?? null,
    accent: env.brand.accent ?? null,
  },
  maxAccounts: env.maxAccounts,
  cookieDomain: env.cookieDomain,
  origin: env.origin,
  scopes: env.oauth ? { ...env.oauth.scopes } : null,
  theme: env.theme ?? null,
});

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

export const Client = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.NullOr(Schema.String),
  uri: Schema.NullOr(Schema.String),
});
export type Client = typeof Client.Type;

export const Grant = Schema.Struct({
  id: Schema.String,
  client: Client,
  scopes: Schema.Array(Scope),
  grantedAt: Schema.String,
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

export interface ConsentRequest {
  readonly client: Client;
  readonly scopes: ReadonlyArray<Scope>;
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
    scopes: Schema.Array(Scope),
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
