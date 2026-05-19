console.log('process.type:', process.type);
console.log('process.defaultApp:', process.defaultApp);
console.log('typeof global.app:', typeof global.app);
// Check if there's a global electron object
console.log('global.electron:', typeof global.electron);
// Check the require cache
const cacheKeys = Object.keys(require.cache).filter(k => k.includes('electron'));
console.log('cache electron entries:', cacheKeys);
