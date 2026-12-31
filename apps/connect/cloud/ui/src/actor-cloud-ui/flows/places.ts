import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import {
  ConnectScreen,
  openingStep,
  screen,
} from '../children/actor-connect-screen/index.ts';
import { CloudUi } from '../index.ts';

export const button = (name: string) => Locator.role('button', { name });

export const press = (name: string) => Act.click(button(name));

export const google = button('Continue with Google');

export const unknown = Flow.place(
  CloudUi,
  'before it is known who you are',
  ({ _tag }) => _tag === 'Unchecked',
);

export const signedOut = Flow.place(
  CloudUi,
  'signed out',
  ({ _tag }) => _tag === 'SignedOut',
);

export const atGoogle = Flow.place(
  CloudUi,
  'at Google',
  ({ _tag }) => _tag === 'SigningIn',
);

type Connect = Parameters<typeof screen>[0];

const connectIs = (name: string, is: (self: Connect) => boolean) =>
  Flow.place(ConnectScreen, `signed in, ${name}`, is);

export const noComputer = connectIs(
  'with no Computer',
  (self) => screen(self)._tag === 'FirstComputer',
);

export const finding = connectIs(
  'while Cloud is asked for your Computers',
  (self) => openingStep(self) === 'finding',
);

export const downloading = connectIs(
  'while Connect downloads',
  (self) => openingStep(self) === 'getting',
);

export const starting = connectIs(
  'while Connect starts',
  (self) => openingStep(self) === 'opening',
);

export const away = connectIs(
  'and Cloud can’t be reached',
  (self) => openingStep(self) === 'away',
);

export const failed = connectIs(
  'and Connect could not open',
  (self) => screen(self)._tag === 'Failed' && openingStep(self) !== 'away',
);

export const open = connectIs(
  'with Connect open',
  (self) => screen(self)._tag === 'Shown',
);

export const broken = connectIs(
  'and Connect broke',
  (self) => screen(self)._tag === 'Broken',
);
