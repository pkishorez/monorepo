export const filesOf = (id: string) => {
  const work = `work/${id}`;
  const assets = `assets/${id}`;
  return {
    work,
    assets,
    download: `${work}/download`,
    info: `${work}/info.json`,
    audio: `${work}/audio.pcm`,
    silences: `${work}/silences.json`,
    pieces: `${work}/pieces`,
    words: `${work}/words.json`,
    sentences: `${work}/sentences.json`,
    claude: `${work}/claude.json`,
    plan: `${work}/plan.json`,
    cuts: `${work}/cuts.json`,
    render: `${work}/render`,
    short: `${work}/video.mp4`,
    workClips: `${work}/clips`,
    thumbnail: (extension: string) => `${assets}/thumbnail.${extension}`,
    original: `${assets}/original.mp4`,
    video: `${assets}/video.mp4`,
    transcriptMd: `${assets}/transcript.md`,
    transcriptFullMd: `${assets}/transcript-full.md`,
    summaryMd: `${assets}/summary.md`,
    clips: `${assets}/clips`,
  };
};
