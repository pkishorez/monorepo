export const lastOf = <A extends ReadonlyArray<unknown>, R>(
  compute: (...args: A) => R,
) => {
  let last: { readonly args: A; readonly value: R } | undefined;
  return (...args: A): R => {
    if (
      last !== undefined &&
      last.args.length === args.length &&
      last.args.every((one, at) => one === args[at])
    )
      return last.value;
    const value = compute(...args);
    last = { args, value };
    return value;
  };
};
