const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
const virtualConsole = new (require('jsdom').VirtualConsole)();
virtualConsole.on('jsdomError', e => console.log('JSDOM ERROR:', e.message, e.detail && e.detail.stack));
virtualConsole.on('error', (...a) => console.log('CONSOLE ERROR:', ...a));
const dom = new JSDOM(html, { runScripts: 'dangerously', resources: 'usable', url: 'http://localhost:8000/', virtualConsole });
const { window } = dom;
window.TextEncoder = TextEncoder;
window.addEventListener('error', e => console.log('WINDOW ERROR:', e.error && e.error.stack || e.message));
setTimeout(() => {
  const doc = window.document;
  doc.querySelector('[data-module="dashboard"]').click();
  setTimeout(() => {
    console.log('canvas:', doc.querySelectorAll('canvas').length);
    try {
      window.dibujarGraficosTablero(window.datosTablero());
      console.log('dibujo manual ok, canvas:', doc.querySelectorAll('canvas').length);
    } catch (e) { console.log('ERROR AL DIBUJAR:', e.stack); }
    process.exit(0);
  }, 300);
}, 1200);
