const names = new Intl.DisplayNames(['en'], { type: 'language' });

const languageName = (language: string) => {
  try {
    return names.of(language) ?? language;
  } catch {
    return language;
  }
};

export const languageProblem = (language: string | null): string | null => {
  const code = language?.split('-')[0]?.toLowerCase();
  return code === undefined || code === 'en'
    ? null
    : `This video is in ${languageName(code)}, and only English can be listened to for now.`;
};
