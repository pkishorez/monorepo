import { Schema } from 'effect';
import { Fake, Scene } from '@kestack/kabuki/fake';

const Who = Schema.Struct({ email: Schema.String, name: Schema.String });

const SignIn = Schema.Struct({
  accounts: Schema.Array(
    Schema.Struct({ id: Schema.String, email: Schema.String }),
  ),
  active: Schema.NullOr(Schema.String),
  asking: Schema.NullOr(Schema.Unknown),
});

const answers = (control: string, description: string) =>
  Fake.steps(Schema.Struct({}).annotate({ description }), () => [
    Scene.control('signIn', control, {}),
  ]);

export const signIn = Fake.group({
  name: 'Sign-in',
  state: Schema.Struct({
    isAsking: Schema.Boolean,
    signedIn: Schema.Array(Schema.String),
    shown: Schema.NullOr(Schema.String),
  }),
  now: (fakes) => {
    const { accounts, active, asking } = Schema.decodeUnknownSync(SignIn)(
      fakes['signIn'],
    );
    return {
      isAsking: asking !== null,
      signedIn: accounts.map(({ email }) => email),
      shown: accounts.find(({ id }) => id === active)?.email ?? null,
    };
  },
  controls: {
    Answer: Fake.steps(
      Who.annotate({
        description: 'Answers the sign-in Connect is asking, as this person.',
      }),
      (who) => [Scene.control('signIn', 'SignInAs', who)],
    ),
    Cancel: answers('Cancel', 'Closes the sign-in Connect is asking.'),
    Expire: answers(
      'EndSignIn',
      'Ends the sign-in of the account shown, as one that ran out.',
    ),
    GoAway: answers(
      'GoAway',
      'The sign-in can’t be reached, as when the service is down.',
    ),
    ComeBack: answers('ComeBack', 'The sign-in can be reached again.'),
    AlreadySignedIn: Fake.steps(
      Who.annotate({
        description: 'Signs this person in here without Connect asking.',
      }),
      (who) => [Scene.control('signIn', 'SignInElsewhere', who)],
    ),
  },
});
