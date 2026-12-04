#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { register } from 'node:module';

const source = new URL('../src/build/cli.ts', import.meta.url);

if (existsSync(source)) {
  const { register: registerTs } = await import('tsx/esm/api');
  register('./source.js', import.meta.url);
  registerTs();
  await import(source.href);
} else {
  await import('../dist/build/cli.js');
}
