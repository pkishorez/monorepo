import { userInfo } from 'node:os';

const SECRETS = ['APP_PASS', 'CONNECT_URL'];

export const envForPrograms = () => ({
  USER: userInfo().username,
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !SECRETS.includes(name)),
  ),
});
