import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import { CodePlugin } from '@kestack/connect-plugin-code/api';

export const SessionAt = Schema.Struct({
  key: Schema.String,
  session: Schema.String,
});
export type SessionAt = typeof SessionAt.Type;

const OnInstance = {
  computer: Schema.String,
  name: Schema.String,
};

export const SessionPage = Page.define({
  description: 'One Session on one code Instance.',
  path: '/:computer/:name/sessions/:session',
  params: { ...OnInstance, session: Schema.String },
  query: { sent: Schema.optionalKey(Schema.String) },
});

export const ProjectPage = Page.define({
  description:
    'One Project on one code Instance, where a new Session starts: the harness cards first while its Computer has none enabled.',
  path: '/:computer/:name/projects/:project',
  params: { ...OnInstance, project: Schema.String },
});

export const SettingsPage = Page.define({
  description:
    'The code Plugin’s settings: each Computer that runs it, with its harness cards.',
  path: '/settings',
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const CodeShape = Page.define({
  description:
    'The code Plugin: the Sessions of every code Instance on every Computer, joined into one list beside the page; a Session, a Project or the settings as the page; and the Project picker that starts a new Session.',
  path: PluginUi.path(CodePlugin),
  requires: [PluginLinks, Store],
  pages: {
    Session: SessionPage,
    Project: ProjectPage,
    Settings: SettingsPage,
  },
  data: { instances: PluginUi.instances },
  model: {
    picking: Schema.Boolean,
    dropped: Schema.Array(Schema.String),
  },
  message: {
    NewSessionAsked: asked(
      {},
      'Open the Project picker to start a new Session: pick a Project, or open a folder on one of your Computers',
    ),
    PickerClosed: {},
    ProjectPicked: { key: Schema.String, project: Schema.String },
    Dropped: { keys: Schema.Array(Schema.String) },
  },
});
