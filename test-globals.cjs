console.log('Global keys containing electron:', Object.keys(globalThis).filter(k => k.toLowerCase().includes('electron')));
console.log('Process properties:', Object.keys(process).filter(k => k.toLowerCase().includes('electron') || k.toLowerCase().includes('app')));
const Module = require('module');
const builtins = Module.builtinModules || [];
console.log('Builtins containing electron:', builtins.filter(b => b.includes('electron')));
// Check if electron is in the require cache
const electronInCache = Object.keys(require.cache).filter(k => k.includes('electron'));
console.log('electron in cache:', electronInCache);
