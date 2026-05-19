const Module = require('module');
console.log('Builtins:', Module.builtinModules.filter(b => b.includes('electron')));

// Try to access internal bindings
try {
  const internal = process._linkedBinding;
  console.log('_linkedBinding type:', typeof internal);
  if (internal) {
    console.log('Available bindings...');
  }
} catch(e) {
  console.log('_linkedBinding error:', e.message);
}

// Check process.atomBinding
try {
  console.log('atomBinding:', typeof process.atomBinding);
} catch(e) {
  console.log('atomBinding error:', e.message);
}

// Check process.electronBinding
try {
  console.log('electronBinding:', typeof process.electronBinding);
} catch(e) {
  console.log('electronBinding error:', e.message);
}

// Check global
Object.getOwnPropertyNames(globalThis).filter(k => k.includes('electron') || k.includes('atom')).forEach(k => console.log('global:', k));
