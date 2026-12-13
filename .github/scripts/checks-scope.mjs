const UNCHECKED = [/^\.changeset\//, /(^|\/)CHANGELOG\.md$/];

export const needsChecks = (files) =>
  files.some((file) => !UNCHECKED.some((pattern) => pattern.test(file)));
