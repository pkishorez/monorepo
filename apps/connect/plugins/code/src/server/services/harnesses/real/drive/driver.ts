const ASIDE =
  'A side question about this conversation follows. Answer it from what you already know here. Do not continue or change the task, and do not use any tools.';

export const asideText = (question: string) => `${ASIDE}\n\n${question}`;

export const CANNOT = 'Code cannot answer this kind of request.';

export const why = (error: { readonly message: string } | string) =>
  typeof error === 'string' ? error : error.message;
