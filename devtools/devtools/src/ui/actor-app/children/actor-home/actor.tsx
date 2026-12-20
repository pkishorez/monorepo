import { View } from '@kestack/kabuki/react';
import { HomeShape } from './shape.js';
import { Body } from './view/index.js';

export const Home = HomeShape.build({});

export const HomeView = View.make(Home, (self) => <Body {...self} />);
