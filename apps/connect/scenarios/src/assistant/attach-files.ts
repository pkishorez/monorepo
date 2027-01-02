import { rmSync, statSync } from 'node:fs';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  appsRunning,
  approve,
  button,
  isSameFile,
  newFolder,
  newPerson,
  openOn,
  see,
  seeComputerOnline,
  seeConnect,
  signIn,
  until,
  uploadsOn,
  writeFile,
} from '../shared/index.ts';
import type { Device } from '../shared/index.ts';

const MEGABYTES = 300;

export const attachFiles = (device: Device) =>
  scenario(
    {
      name: `Attach files, on a ${device.name.toLowerCase()}`,
      about:
        'Files reach the Computer unchanged, also when Connect restarts halfway, and a removed one is gone from it.',
      after: appsRunning,
    },
    async (run, { cloudUi }) => {
      const folder = newFolder();
      try {
        const computer = await run.start('connect/launcher');
        const page = await openOn(run, device, cloudUi);
        await run.step('Sign in, and connect a Computer', async () => {
          await signIn(page, newPerson());
          await approve(page, computer);
          await seeConnect(page);
        });
        const uploads = await uploadsOn(run, computer);
        const attach = (...files: ReadonlyArray<string>) =>
          page.locator('input[type=file]').setInputFiles([...files]);
        const arrives = async (file: string) => {
          await until(() => uploads.sizeOf(file)).toBe(statSync(file).size);
          expect(await isSameFile(file, uploads.find(file)!)).toBe(true);
        };
        await run.step('Attach two files, and they arrive', async () => {
          await button(page, 'Assistant').click();
          const files = [
            writeFile(folder, 'Lease.pdf', 2),
            writeFile(folder, 'Über die Blumen.zip', 9),
          ];
          await attach(...files);
          for (const file of files) await arrives(file);
        });
        const film = writeFile(folder, 'Film.mov', MEGABYTES);
        await run.step('Attach a large one, and Connect restarts', async () => {
          const attached = attach(film);
          await until(() => uploads.sizeOf(film)).toBeGreaterThan(0);
          await run.stop(computer);
          const arrived = uploads.sizeOf(film);
          expect(arrived).toBeGreaterThan(0);
          expect(arrived).toBeLessThan(statSync(film).size);
          await attached;
          expect(uploads.sizeOf(film)).toBe(arrived);
          await run.start(computer);
          await computer.printed(/Connect is (Online)/);
        });
        await run.step('It goes on by itself, and arrives whole', async () => {
          await arrives(film);
          await see(button(page, 'Remove Film.mov'));
        });
        await run.step('Remove it, and it is gone', async () => {
          await button(page, 'Remove Film.mov').click();
          await until(() => uploads.find(film)).toBeUndefined();
          await button(page, 'Computers').click();
          await seeComputerOnline(page);
        });
      } finally {
        rmSync(folder, { recursive: true });
      }
    },
  );
