import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TEN_YEARS = '3650';

export const certificateIn = (dataFolder: string) => {
  const folder = join(dataFolder, 'wifi');
  const key = join(folder, 'key.pem');
  const cert = join(folder, 'certificate.pem');
  if (!existsSync(key) || !existsSync(cert)) {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        key,
        '-out',
        cert,
        '-days',
        TEN_YEARS,
        '-subj',
        '/CN=DevTools on this Wi-Fi',
      ],
      { stdio: 'ignore' },
    );
  }
  return { key: readFileSync(key), cert: readFileSync(cert) };
};
