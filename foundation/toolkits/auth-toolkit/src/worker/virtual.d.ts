declare module 'virtual:kabuki-start/worker' {
  const worker: {
    fetch: (request: Request, env: unknown) => Promise<Response>;
  };
  export default worker;
}
