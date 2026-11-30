export const prefersKeyboard = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches;
