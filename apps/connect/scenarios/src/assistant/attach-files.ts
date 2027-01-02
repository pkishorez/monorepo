import { rmSync, statSync } from 'node:fs';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  isSameFile,
  newFolder,
  see,
  seeComputerOnline,
  signedIn,
  until,
  uploadsOn,
  withAComputer,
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
      after: withAComputer,
      isAlone: true,
    },
    async (run, { person, cloudUi, computer }) => {
      const folder = newFolder();
      try {
        const { page } = await signedIn(run, device, cloudUi, person);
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
          await run.start(computer);
          const arrived = uploads.sizeOf(film);
          expect(arrived).toBeGreaterThan(0);
          expect(arrived).toBeLessThan(statSync(film).size);
          await attached;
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
