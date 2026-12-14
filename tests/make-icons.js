import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
for (const s of [192, 512]) { await p.setViewportSize({ width: s, height: s }); await p.goto('' + (process.env.BASE || 'http://127.0.0.1:8765/') + 'icons/icon.svg'); await p.screenshot({ path: '' + (process.env.OUT || 'icons/') + 'icon-' + s + '.png', omitBackground: true }); }
await b.close(); console.log('icons ok');
