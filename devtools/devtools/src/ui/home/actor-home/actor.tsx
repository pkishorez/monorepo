import { View } from '@kestack/kabuki/react';
import { HomeShape, init, updates, workers } from './logic/index.js';
import { Body } from './view/index.js';

export const Home = HomeShape.build({ init, on: updates, workers });

export const HomeView = View.make(Home, (self) => <Body {...self} />);
