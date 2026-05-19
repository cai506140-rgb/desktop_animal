// Try requiring electron builtins
try {
  const browserInit = require('electron/js2c/browser_init');
  console.log('browser_init type:', typeof browserInit);
  console.log('browser_init keys:', Object.keys(browserInit).slice(0, 10));
} catch(e) {
  console.log('browser_init error:', e.message);
}

// Try the actual module resolution
const Module = require('module');
const resolveFilename = Module._resolveFilename;

// Check what path electron resolves to
try {
  const resolved = resolveFilename('electron', module, false);
  console.log('electron resolves to:', resolved);
} catch(e) {
  console.log('electron resolve error:', e.message);
}

try {
  const resolved = resolveFilename('electron/main', module, false);
  console.log('electron/main resolves to:', resolved);
} catch(e) {
  console.log('electron/main resolve error:', e.message);
}
