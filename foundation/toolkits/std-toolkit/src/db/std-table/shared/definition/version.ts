/**
 * The name a table version goes by: `app` for v1, and `app@v4` for v4, so the
 * versions of one table are never mistaken for each other.
 */
export type VersionedName<
  Name extends string,
  Version extends string,
> = Version extends 'v1' ? Name : `${Name}@${Version}`;

const VERSIONED = /^(.*)@v([1-9]\d*)$/;

const VERSION = /^v([1-9]\d*)$/;

export const versionedName = (name: string, version: string): string => {
  if (VERSIONED.test(name))
    throw new Error(
      `Table name "${name}" must not carry a version: pass it as StdTable.define's second argument`,
    );
  if (!VERSION.test(version))
    throw new Error(
      `Table "${name}" has the version "${version}": write it as v1, v2, v3`,
    );
  return version === 'v1' ? name : `${name}@${version}`;
};

export const splitVersionedName = (
  logicalName: string,
): { readonly name: string; readonly version: number } => {
  const [, name, version] = VERSIONED.exec(logicalName) ?? [];
  return name === undefined
    ? { name: logicalName, version: 1 }
    : { name, version: Number(version) };
};
