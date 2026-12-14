declare module '*?worker&inline' {
  const SQLiteWorker: new (options: {
    readonly name: string;
    readonly type: 'module';
  }) => Worker;
  export default SQLiteWorker;
}
