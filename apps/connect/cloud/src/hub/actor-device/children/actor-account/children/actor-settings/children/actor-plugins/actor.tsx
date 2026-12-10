import { View } from '@kestack/kabuki/react';
import { init, PluginsShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugins = PluginsShape.build({ init, on: updates });

export const PluginsView = View.make(Plugins, (self) => <Body {...self} />);
