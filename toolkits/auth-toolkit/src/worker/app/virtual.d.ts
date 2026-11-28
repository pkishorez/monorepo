/** Kabuki Start's server entry, which its Vite plugin writes: the pages as a Worker. */
declare module 'virtual:kabuki-start/worker' {
  const worker: {
    fetch: (request: Request, env: unknown) => Promise<Response>;
  };
  export default worker;
}
