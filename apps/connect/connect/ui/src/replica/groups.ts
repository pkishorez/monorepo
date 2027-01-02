import { Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { COMPUTER_GROUP } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export const AccountGroup = Replica.root().child(DEVICE.group);

export const AppGroup = AccountGroup.child('app');

export const AppRowsGroup = AppGroup.child(COMPUTER_GROUP);

export const ComputerGroup = AccountGroup.child('computer');

export const ChatGroup = ComputerGroup.child('chat');

export const TheComputer = { account: Schema.String, computer: Schema.String };
