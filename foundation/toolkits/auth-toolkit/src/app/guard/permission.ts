/** One thing a person may let someone else's app do, as `Authz.Permissions` made it. */
export interface Permission<Name extends string = string> {
  /** Its name in an Access Token: the area, a colon and the permission, such as `todos:read`. */
  readonly name: Name;
  /** What the person reads before they allow it. */
  readonly words: string;
}

/** Every permission of one API, by area: what `Authz.Permissions` gives back. */
export type Permissions = Readonly<
  Record<string, Readonly<Record<string, Permission>>>
>;

export const permissionList = (
  permissions: Permissions | 'none',
): ReadonlyArray<Permission> =>
  permissions === 'none'
    ? []
    : Object.values(permissions).flatMap((area) => Object.values(area));
