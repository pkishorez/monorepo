import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.env['PARTNER_HOME'] ?? '';

mkdirSync(folder, { recursive: true });

export const kept = <A extends object>(name: string) => {
  const file = join(folder, `${name}.json`);
  const read = (): Partial<A> => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Partial<A>;
    } catch {
      return {};
    }
  };
  return {
    read,
    save: (changes: Partial<A>) =>
      writeFileSync(file, JSON.stringify({ ...read(), ...changes }), {
        mode: 0o600,
      }),
  };
};
