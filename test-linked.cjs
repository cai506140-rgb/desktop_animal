const Module = require('module');

// Try various binding names
const bindingNames = [
  'electron', 'electron_common', 'electron_browser', 'electron_main',
  'app', 'browser', 'renderer',
];

for (const name of bindingNames) {
  try {
    const result = process._linkedBinding(name);
    console.log(name + ':', typeof result, result ? 'OK' : 'null');
  } catch(e) {
    console.log(name + ': ERROR -', e.message.slice(0, 60));
  }
}

// Try to find any electron-related bindings
console.log('\n--- Trying electron/js2c modules ---');
const builtins = Module.builtinModules.filter(b => b.includes('electron'));
for (const name of builtins) {
  try {
    require(name);
    console.log(name + ': OK');
  } catch(e) {
    console.log(name + ': ERROR -', e.message.slice(0, 60));
  }
}
