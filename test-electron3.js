const e = require('electron');
console.log('type:', typeof e);
if (typeof e === 'object') {
  console.log('has app:', 'app' in e);
  console.log('some keys:', Object.keys(e).slice(0, 10));
}
