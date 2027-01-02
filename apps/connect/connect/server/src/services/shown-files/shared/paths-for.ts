const decoded = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const absolute = (said: string, home: string) => {
  if (said.startsWith('/')) return said;
  return `${home}/${said.replace(/^~\//, '')}`;
};

export const pathsFor = (said: string, home: string) => {
  if (said === '' || said.includes('\0')) return [];
  const local = /^file:\/\/(?:localhost)?(\/.*)$/i.exec(said)?.[1];
  if (local !== undefined) return [decoded(local)];
  const path = absolute(said, home);
  return [...new Set([path, decoded(path), path.replace(/(:\d+){1,2}$/, '')])];
};
