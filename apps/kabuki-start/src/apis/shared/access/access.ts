import { Authz } from '@kestack/auth-toolkit';

export const OWNER = 'kishore.iiitn@gmail.com';

export const ownerOnly = Authz.policy(
  ({ user }) => user.email === OWNER,
  `Only ${OWNER} may call this`,
);

export const LEVELS = ['public', 'authenticated', 'authorized'] as const;

export type Level = (typeof LEVELS)[number];
