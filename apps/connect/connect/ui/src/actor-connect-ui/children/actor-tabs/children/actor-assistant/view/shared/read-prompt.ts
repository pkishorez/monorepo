export const readPrompt = (form: HTMLFormElement) => {
  const field = form.elements.namedItem('text');
  if (!(field instanceof HTMLTextAreaElement)) return null;
  const text = field.value.trim();
  if (text === '') return null;
  form.reset();
  return { promptId: crypto.randomUUID(), text };
};
