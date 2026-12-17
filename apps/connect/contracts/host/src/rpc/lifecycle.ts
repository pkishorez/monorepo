import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Storage } from './computers.js';
import { HostRefused, Id } from './refused.js';

export const Insets = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});
export type Insets = typeof Insets.Type;

export const zeroInsets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export const Theme = Schema.Literals(['light', 'dark']);
export type Theme = typeof Theme.Type;

export const PageVersion = Schema.Struct({
  version: Schema.String,
  note: Schema.String,
  builtAt: Schema.NullOr(Schema.Finite),
});
export type PageVersion = typeof PageVersion.Type;

export const InstalledPage = Schema.Struct({
  version: Schema.String,
  installedAt: Schema.Finite,
  newer: Schema.NullOr(Schema.String),
  busy: Schema.NullOr(Schema.Literals(['checking', 'updating'])),
  failed: Schema.NullOr(Schema.String),
});
export type InstalledPage = typeof InstalledPage.Type;

export const PageUpdating = Schema.Literals([
  'offline',
  'current',
  'updating',
  'stuck',
]);
export type PageUpdating = typeof PageUpdating.Type;

export const PageUpdate = Schema.Struct({
  state: PageUpdating,
  served: Schema.NullOr(Schema.String),
});
export type PageUpdate = typeof PageUpdate.Type;

export const ThemeName = Schema.String.check(Schema.isMaxLength(64));

export const PageState = Schema.Struct({
  insets: Insets,
  screen: Insets,
  keyboard: Schema.optionalKey(Schema.Finite),
  theme: Theme,
  themeName: Schema.optionalKey(ThemeName),
  version: Schema.NullOr(PageVersion),
  installed: Schema.NullOr(InstalledPage),
  update: Schema.optionalKey(PageUpdate),
  account: Schema.optionalKey(Schema.String),
  storage: Schema.optionalKey(Storage),
});
export type PageState = typeof PageState.Type;

export const SettingsPlace = Schema.Literals(['computers']);
export type SettingsPlace = typeof SettingsPlace.Type;

const Keep = Schema.Array(Schema.String);

export const TidyPlan = Schema.Union([
  Schema.TaggedStruct('Accounts', { keep: Keep }),
  Schema.TaggedStruct('Computers', { account: Schema.String, keep: Keep }),
]);
export type TidyPlan = typeof TidyPlan.Type;

export const TidyAsked = Schema.Struct({ id: Id, plan: TidyPlan });
export type TidyAsked = typeof TidyAsked.Type;

export const Tidied = Schema.Struct({
  id: Id,
  failed: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
});
export type Tidied = typeof Tidied.Type;

export const LifecycleRpc = RpcGroup.make(
  Rpc.make('Page', {
    success: PageState,
    stream: true,
  }),
  Rpc.make('Drawn', {
    success: Schema.Void,
  }),
  Rpc.make('SetImmersive', {
    payload: { immersive: Schema.Boolean },
    success: Schema.Void,
  }),
  Rpc.make('OpenSettings', {
    payload: { place: SettingsPlace },
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('CheckForUpdate', {
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('UpdateNow', {
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('Tidy', {
    success: TidyAsked,
    stream: true,
  }),
  Rpc.make('Tidied', {
    payload: Tidied,
    success: Schema.Void,
  }),
);
