import { View } from '@kestack/kabuki/react';
import { HomeShape } from './logic/shared/index.js';
import { Body } from './view/index.js';

export const Home = HomeShape.build({});

export const HomeView = View.make(Home, (self) => <Body {...self} />);
