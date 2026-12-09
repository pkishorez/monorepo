const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emailOf = (text: string) => text.trim().toLowerCase();

export const isEmail = (text: string) => EMAIL.test(emailOf(text));

export const recipientsOf = (
  emails: ReadonlyArray<string>,
  own: string,
): ReadonlyArray<string> => [
  ...new Set(
    emails
      .map(emailOf)
      .filter((email) => isEmail(email) && email !== emailOf(own)),
  ),
];
