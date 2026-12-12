import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const ticketWith = <S extends Schema.Codec<any, any>>(address: S) =>
  ESchema.make('Ticket', {
    title: Schema.String,
    addresses: Schema.Array(address),
  }).build();

const AddressV1 = ESchema.make('Address', { city: Schema.String }).build();
const AddressV2 = ESchema.make('Address', { city: Schema.String })
  .evolve('v2', { country: Schema.String }, (v1) => ({
    ...v1,
    country: 'unknown',
  }))
  .build();

const stored = {
  _v: 'v1',
  title: 'Fix billing',
  addresses: [{ _v: 'v1', city: 'Pune' }, { city: 'Lima' }],
};
const read = (schema: Schema.Codec<any, any>) =>
  Effect.runSync(Schema.decodeUnknownEffect(schema)(stored)).addresses;

console.log({
  before: read(ticketWith(AddressV1.schema).schema),
  after: read(ticketWith(AddressV2.schema).schema),
});
