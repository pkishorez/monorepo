import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.env['PARTNER_HOME'] ?? '';

export const kept = <A extends object>(visitor: string, name: string) => {
  const own = join(folder, visitor);
  const file = join(own, `${name}.json`);
  const read = (): Partial<A> => {
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Partial<A>;
    } catch {
      return {};
    }
  };
  return {
    read,
    save: (changes: Partial<A>) => {
      mkdirSync(own, { recursive: true });
      writeFileSync(file, JSON.stringify({ ...read(), ...changes }), {
        mode: 0o600,
      });
    },
  };
};
