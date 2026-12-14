import { Console, Effect } from 'effect';
import { Runtime, Snapshot } from '@kestack/kabuki';
import type { Entry } from '@kestack/kabuki/types';
import { SketchLive } from '../components/sketch.ts';

export const program = Effect.gen(function* () {
  // A Runtime keeps no log. Keep one beside it: make the Runtime stopped,
  // keep the Snapshot it starts from and every entry it plays, then start it.
  const app = yield* Runtime.scoped(SketchLive, { running: false });
  const start = app.snapshot;
  const log: Array<Entry> = [];
  app.subscribe((entries) => {
    log.push(...entries);
  });
  yield* Effect.promise(() => app.start());

  // The colour picked, and the first row of cells, to keep each line short.
  const seen = ({ model }: { readonly model: typeof app.root.model }) => ({
    colour: model.colour,
    row: model.cells.slice(0, 5),
  });

  app.root.send({ _tag: 'Painted', cell: 0 });
  app.root.send({ _tag: 'Picked', colour: 'rose' });
  app.root.send({ _tag: 'Painted', cell: 1 });
  yield* Console.log('now', seen(app.root));
  yield* Console.log(
    'kept',
    log.map((entry) => ('message' in entry ? entry.message : entry.data)),
  );

  // Play every entry again from the start: the app as it is now.
  const replayed = Snapshot.replay(SketchLive, start, log);
  yield* Console.log(
    'replayed is now',
    JSON.stringify(Snapshot.save(SketchLive, replayed)) ===
      JSON.stringify(Snapshot.save(SketchLive, app.snapshot)),
  );

  // Play only the first: the app right after it. A look only, as the
  // Runtime stays where it is.
  const past = Snapshot.replay(SketchLive, start, log.slice(0, 1));
  yield* Console.log('after the first', seen(past.root));

  // To carry on from there, the same Runtime becomes that Snapshot, and
  // the entries after it no longer happened.
  yield* Effect.promise(() => app.restore(past));
  log.splice(1);
  yield* Console.log('restored', seen(app.root));

  app.root.send({ _tag: 'Painted', cell: 2 });
  yield* Console.log('painted', seen(app.root));

  // The log is plain JSON: send it anywhere, and replay it there.
  return { kept: log.length, bytes: JSON.stringify(log).length };
});
