import { View } from '@kestack/kabuki/react';
import { init, PluginsShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugins = PluginsShape.build({ init, on: updates, workers });

export const PluginsView = View.make(Plugins, (self) => <Body {...self} />);
