import { emailOf, isEmail } from '../../../../../server/rpc/contract/index.ts';

const NOT_AN_EMAIL = 'That doesn’t look like an email address.';

const YOUR_OWN = 'That’s your own email. Share it with someone else.';

export const emailsWith = (
  typed: string,
  own: string,
  emails: ReadonlyArray<string>,
):
  | { readonly refused: string }
  | { readonly emails: ReadonlyArray<string> } => {
  const email = emailOf(typed);
  if (!isEmail(email)) return { refused: NOT_AN_EMAIL };
  if (email === emailOf(own)) return { refused: YOUR_OWN };
  return { emails: emails.includes(email) ? emails : [...emails, email] };
};
