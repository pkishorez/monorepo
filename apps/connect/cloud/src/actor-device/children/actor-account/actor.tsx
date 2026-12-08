import { View } from '@kestack/kabuki/react';
import { AccountShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Account = AccountShape.build({ init, on: updates, workers });

export const AccountView = View.make(Account, (self) => <Body {...self} />);
