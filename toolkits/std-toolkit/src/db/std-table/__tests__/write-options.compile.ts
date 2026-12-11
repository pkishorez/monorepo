import { Schema } from 'effect';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../table/index.js';

const table = StdTable.define('write-options').primary('pk', 'sk').build();
const schema = EntityESchema.make('Probe', 'probeId', {
  n: Schema.Finite,
}).build();
const {
  entities: { probes: probe },
} = StdTable.make(table, {
  probes: table.entity(schema).primary().build(),
});
const key = { probeId: 'a' };

// An entity invariant, or a last-write-wins clobber, but never both: the
// invariant judges a value that only the `_u` condition still holds.
probe.tx.update(key, { n: 1 }, { check: (current) => current.n > 0 });
probe.tx.update(key, { n: 1 }, { lastWriteWins: true });
probe.tx.delete(key, { check: (current) => current.n > 0 });
probe.tx.delete(key, { lastWriteWins: true });

type Assert<T extends false> = T;
type Options = NonNullable<Parameters<typeof probe.tx.update>[2]>;
type Both = {
  readonly check: (current: { readonly n: number }) => boolean;
  readonly lastWriteWins: true;
};

// Fails to compile the moment the pair becomes assignable again.
export type BothRejected = Assert<Both extends Options ? true : false>;
