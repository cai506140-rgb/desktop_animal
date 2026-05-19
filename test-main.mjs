import * as electron from 'electron/main';
const { app } = electron;
console.log('typeof app:', typeof app);
if (app) {
  app.whenReady().then(() => { console.log('READY!'); app.quit(); });
}
