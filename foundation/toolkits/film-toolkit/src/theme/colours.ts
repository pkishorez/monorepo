const preset = {
  clay: { light: '#e7e5e4', dark: '#9e9fa1' },
  grey: { light: '#79716b', dark: '#6b6c6f' },
  dark: { light: '#292524', dark: '#0b0b0d' },
  ink: { light: '#292524', dark: '#f4f4f5' },
  sheet: { light: '#fafafa', dark: '#babbbd' },
  paper: { light: '#fafafa', dark: '#fafafa' },
  red: { light: '#fb2c36', dark: '#f23a4b' },
  orange: { light: '#ff6900', dark: '#f76a1c' },
  amber: { light: '#ffb900', dark: '#f5a80f' },
  green: { light: '#009966', dark: '#10a871' },
  teal: { light: '#00bba7', dark: '#10a599' },
  sky: { light: '#00a6f4', dark: '#1b9ae6' },
  water: { light: '#b8e6fe', dark: '#1b3a55' },
  blue: { light: '#1447e6', dark: '#2f6cff' },
  violet: { light: '#7f22fe', dark: '#7a4cf5' },
  pink: { light: '#f6339a', dark: '#ec3a92' },
  editor: { light: '#fafafa', dark: '#b0b1b3' },
  frame: { light: '#e7e5e4', dark: '#2f2f33' },
  codeText: { light: '#292524', dark: '#0f0f11' },
  codeQuiet: { light: '#79716b', dark: '#434447' },
  codeKeyword: { light: '#8b3fc4', dark: '#5a1f94' },
  codeString: { light: '#2f7d4f', dark: '#0f5230' },
  codeName: { light: '#9a5b00', dark: '#693a00' },
  codeValue: { light: '#b3410f', dark: '#8a2305' },
};

export type Colour = keyof typeof preset;

export type Hex = `#${string}`;

export type Colours = Readonly<Record<Colour, string>>;

export const coloursFor = (theme: 'light' | 'dark') =>
  Object.fromEntries(
    Object.entries(preset).map(([name, hex]) => [name, hex[theme]]),
  ) as Colours;
