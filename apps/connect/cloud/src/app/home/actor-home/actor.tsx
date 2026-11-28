import { View } from '@kestack/kabuki/react';
import { HomeShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Home = HomeShape.build({ init, on: updates, workers });

export const HomeView = View.make(Home, (self) => <Body {...self} />);
