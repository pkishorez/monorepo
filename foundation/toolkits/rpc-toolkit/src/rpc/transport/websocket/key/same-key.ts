/** Whether `given` is `key`, taking as long to say no however much of it is right. */
export const sameKey = (given: string, key: string) => {
  let differ = given.length ^ key.length;
  for (let at = 0; at < key.length; at++)
    differ |= given.charCodeAt(at) ^ key.charCodeAt(at);
  return differ === 0;
};
