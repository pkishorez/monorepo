import type { CDPSession } from 'playwright-core';

const WAITS = { still: 30, stillWithFrames: 150, atMost: 500, images: 5000 };

const settle = async (waits: typeof WAITS): Promise<void> => {
  const framed = document.querySelector('iframe') !== null;
  const stillFor = framed ? waits.stillWithFrames : waits.still;
  let quiet: ReturnType<typeof setTimeout>;
  const stillness = Promise.withResolvers<void>();
  const changes = new MutationObserver(() => {
    clearTimeout(quiet);
    quiet = setTimeout(stillness.resolve, stillFor);
  });
  changes.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  });
  quiet = setTimeout(stillness.resolve, stillFor);
  setTimeout(stillness.resolve, waits.atMost);
  await stillness.promise;
  changes.disconnect();
  const onScreen = [...document.images].filter((image) => {
    const { top, bottom, left, right } = image.getBoundingClientRect();
    return (
      image.checkVisibility() &&
      bottom > 0 &&
      right > 0 &&
      top < innerHeight &&
      left < innerWidth
    );
  });
  await Promise.race([
    Promise.allSettled(onScreen.map((image) => image.decode())),
    new Promise((late) => setTimeout(late, waits.images)),
  ]);
  await document.fonts.ready;
  for (const animation of document.getAnimations()) {
    const end = animation.effect?.getComputedTiming().endTime;
    if (end === Infinity) animation.cancel();
    else animation.finish();
  }
};

export const settled = async (protocol: CDPSession): Promise<void> => {
  const { exceptionDetails } = await protocol.send('Runtime.evaluate', {
    expression: `(${settle})(${JSON.stringify(WAITS)})`,
    awaitPromise: true,
  });
  if (exceptionDetails)
    throw new Error(exceptionDetails.exception?.description);
};
