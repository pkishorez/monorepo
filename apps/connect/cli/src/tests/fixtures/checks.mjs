console.log('looking around');
const kept = ['PLUGIN_DATA', 'CONNECT_TOKEN'].filter(
  (name) => process.env[name] !== undefined,
);
const failed =
  process.argv[2] === '--checks' ? ['Install git.', 'Install node.'] : [];
console.log(JSON.stringify([...failed, ...kept]));
