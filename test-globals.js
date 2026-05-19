console.log('Global keys containing electron:', Object.keys(globalThis).filter(k => k.toLowerCase().includes('electron')));
console.log('Global keys containing app:', Object.keys(globalThis).filter(k => k.toLowerCase().includes('app')));
console.log('Process properties:', Object.keys(process).filter(k => k.toLowerCase().includes('electron') || k.toLowerCase().includes('app')));
// Try to find the electron module via Module
const Module = require('module');
const builtins = Module.builtinModules || [];
console.log('Builtins containing electron:', builtins.filter(b => b.includes('electron')));
