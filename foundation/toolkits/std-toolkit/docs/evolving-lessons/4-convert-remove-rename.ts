import { Effect, Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';

const Meeting = ESchema.make('Meeting', {
  startsAt: Schema.DateFromString,
}).build();

const Account = ESchema.make('Account', {
  handle: Schema.String,
  nickname: Schema.String,
})
  .evolve('v2', { nickname: null }, ({ handle }) => ({ handle }))
  .build();

const Person = ESchema.make('Person', {
  firstName: Schema.String,
  lastName: Schema.String,
})
  .evolve(
    'v2',
    { firstName: null, lastName: null, fullName: Schema.String },
    ({ firstName, lastName }) => ({ fullName: `${firstName} ${lastName}` }),
  )
  .build();

const meeting = Effect.runSync(
  Schema.decodeUnknownEffect(Meeting.schema)({
    _v: 'v1',
    startsAt: '2026-01-31T09:00:00.000Z',
  }),
);
const account = Effect.runSync(
  Schema.decodeUnknownEffect(Account.schema)({
    _v: 'v1',
    handle: 'ada',
    nickname: 'countess',
  }),
);
const person = Effect.runSync(
  Schema.decodeUnknownEffect(Person.schema)({
    _v: 'v1',
    firstName: 'Ada',
    lastName: 'Lovelace',
  }),
);

console.log({ meeting, account, person });
