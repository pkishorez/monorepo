export const longestRun = (places: ReadonlyArray<number>): Array<number> => {
  const ends: Array<number> = [];
  const back: Array<number | undefined> = [];
  places.forEach((place, at) => {
    const last = ends.at(-1);
    if (last === undefined || places[last]! < place) {
      back.push(last);
      ends.push(at);
      return;
    }
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (places[ends[middle]!]! < place) low = middle + 1;
      else high = middle;
    }
    back.push(ends[low - 1]);
    ends[low] = at;
  });
  const run: Array<number> = [];
  for (let at = ends.at(-1); at !== undefined; at = back[at])
    run.push(places[at]!);
  return run.reverse();
};
