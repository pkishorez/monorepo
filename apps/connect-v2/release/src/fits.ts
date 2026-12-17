export const rangeOf = (version: string): string =>
  version.replace(/\d+$/, 'x');

export const fits = (dependsOn: string, above: string): boolean => {
  const [major, minor] = dependsOn.split('.').map(Number);
  const [aboveMajor, aboveMinor] = above.split('.').map(Number);
  return major === aboveMajor && minor! <= aboveMinor!;
};
