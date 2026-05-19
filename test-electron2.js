console.log('process.type:', process.type);
console.log('process.versions.electron:', process.versions.electron);
// In Electron, the APIs are available via require('electron') but 
// require might be intercepted differently
try {
  // Try the internal electron module
  const Module = require('module');
  const electronPath = Module._resolveFilename('electron', module, false);
  console.log('Resolved electron path:', electronPath);
} catch(e) {
  console.log('Resolve error:', e.message);
}
