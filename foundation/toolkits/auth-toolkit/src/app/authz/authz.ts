import type { Tool } from 'effect/ai';
import type { HttpApiEndpoint } from 'effect/http-api';
import type { Rpc } from 'effect/rpc';

import {
  AccountChanged,
  Forbidden,
  Unauthenticated,
  Unavailable,
  User,
  type Permission,
} from '../guard/index.js';
import {
  isTool,
  labelled,
  openToAll,
  sharedTool,
  type HttpTarget,
  type Labelled,
  type Public,
  type RpcTarget,
  type SharedTool,
} from './label.js';
import { Permissions } from './permissions.js';
import { Policy } from './policy.js';

/**
 * Open to anyone, signed in or not: its handler never learns who calls.
 *
 * On a single call only, so that none is opened by being added to a group.
 */
const open = <T extends Rpc.Any | HttpApiEndpoint.Constraint>(
  target: T,
): Public<T> => openToAll(target) as Public<T>;

/**
 * Open to a person signed in to one of your own websites or apps, and never to
 * someone else's app.
 *
 * On a group, it is for each call without a label of its own.
 */
const required = <T extends RpcTarget | HttpTarget>(target: T): Labelled<T> =>
  labelled({ kind: 'required' })(target) as Labelled<T>;

/** What `Authz.shared(permission)` labels: a call, a group, or an MCP tool. */
export type Shared = <T extends Tool.Any | RpcTarget | HttpTarget>(
  target: T,
) => T extends Tool.Any ? SharedTool<T> : Labelled<T>;

/**
 * As `Authz.required`, and also open to someone else's app that the person
 * gave `permission`, on an API whose Guard lets such apps in.
 *
 * It is the only label an MCP tool takes.
 */
const shared = (permission: Permission): Shared =>
  ((target: Tool.Any | RpcTarget | HttpTarget) =>
    isTool(target)
      ? sharedTool(permission, target)
      : labelled({ kind: 'shared', permission })(target)) as Shared;

const Errors = { Unauthenticated, Forbidden, Unavailable, AccountChanged };

/**
 * Who may make each call, in the contract both sides import.
 *
 * Every call has one label, `public`, `required` or `shared(permission)`, and a
 * policy adds to it. `User` is who called, and `Errors` are what a refused call
 * fails with. `serve` from `server/...` checks it all.
 */
export const Authz = {
  public: open,
  required,
  shared,
  Permissions,
  Policy,
  User,
  Errors,
};

type UserService = User;
type UnauthenticatedError = Unauthenticated;
type ForbiddenError = Forbidden;
type UnavailableError = Unavailable;
type AccountChangedError = AccountChanged;

export declare namespace Authz {
  /** The Service a handler reads the caller from. */
  export type User = UserService;
  export namespace Errors {
    /** Nobody is signed in: 401. */
    export type Unauthenticated = UnauthenticatedError;
    /** This caller may not: 403. */
    export type Forbidden = ForbiddenError;
    /** The Auth Worker could not be asked: 503. */
    export type Unavailable = UnavailableError;
    /** A Browser call whose `expect-user` is not the cookie's Active Account: 409. */
    export type AccountChanged = AccountChangedError;
  }
}
