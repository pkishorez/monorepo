export interface Environment {
  readonly name: string;
  readonly cloud: string;
  readonly auth: string;
}

export const environmentNamed = (name: string): Environment | null => {
  if (name === 'production')
    return {
      name,
      cloud: 'https://connect.kishore.app',
      auth: 'https://auth.kishore.app',
    };
  if (name === 'local')
    return {
      name,
      cloud: process.env['CLOUD_URL'] ?? 'http://localhost:14500',
      auth: process.env['AUTH_URL'] ?? 'https://auth.kishore.computer',
    };
  if (name === 'staging' || /^pr\d+$/.test(name))
    return {
      name,
      cloud: `https://${name === 'staging' ? '' : `${name}-`}connect.kestack.dev`,
      auth: 'https://auth.kestack.dev',
    };
  return null;
};
