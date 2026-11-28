process.send?.({ step: 'reading its config' });
console.error('no config at ~/.echo');
process.send?.({ failed: 'its config file is missing' }, () => process.exit(2));
