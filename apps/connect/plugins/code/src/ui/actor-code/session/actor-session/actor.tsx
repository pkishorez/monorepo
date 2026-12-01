import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  init,
  SessionRow,
  SessionShape,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Session = SessionShape.build({
  init,
  on: updates,
  workers,
  data: {
    session: SessionRow.follow(({ model }) => ({
      key: model.key,
      session: model.session,
    })),
    instances: PluginUi.readInstances(CodePlugin),
  },
});

export const SessionView = View.make(Session, (self) => <Body {...self} />);
