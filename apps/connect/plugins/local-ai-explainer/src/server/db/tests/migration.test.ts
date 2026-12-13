import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { explainerTable } from '../index.ts';
import { migrate } from '../../migrations/index.ts';
import type { FilesService } from '@kestack/connect-plugin/server';
it('imports legacy requests, responses and file references once, leaving originals intact', async () => {
  const root = mkdtempSync(join(tmpdir(), 'explainer-import-'));
  try {
    const original = JSON.stringify([
      {
        id: 'legacy',
        createdAt: 10,
        topic: 'A lesson',
        voice: 'kokoro',
        model: '',
        agent: 'claude',
        state: 'working',
        progress: 'Rendering',
        sources: [],
        lessons: [
          {
            title: 'Watch',
            url: '/c/old/files/lessons/legacy/0.mp4',
            transcript: 'hello',
          },
        ],
      },
    ]);
    writeFileSync(join(root, 'series.json'), original);
    writeFileSync(join(root, 'legacy.json'), '{"lessons":[]}');
    const files = {
      url: (path: string) => '/c/new/files/' + path,
    } as FilesService;
    await Effect.runPromise(
      Effect.gen(function* () {
        const { series, responses } = explainerTable.entities;
        const key = { list: 'series', id: 'legacy' };
        yield* migrate(root, files);
        expect((yield* series.get(key))?.value.lessons[0]?.path).toBe(
          'lessons/legacy/0.mp4',
        );
        expect(
          (yield* responses.get({ series: 'legacy', id: 'plan' }))?.value
            .answer,
        ).toBe('{"lessons":[]}');
        yield* series.getAndUpdate(key, { watched: [0] });
        yield* migrate(root, files);
        expect((yield* series.get(key))?.value.watched).toEqual([0]);
      }).pipe(Effect.provide(Memory.bind(explainerTable).layer)),
    );
    expect(readFileSync(join(root, 'series.json'), 'utf8')).toBe(original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
