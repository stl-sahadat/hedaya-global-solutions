import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
console.log('ws', ver.webSocketDebuggerUrl);
const browser = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
console.log('connected, pages:', (await browser.pages()).length);
const page = await browser.newPage();
try {
  const r = await page.goto('https://hgspro.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  console.log('status', r && r.status(), 'title', await page.title());
} catch (e) { console.error('GOTO ERR', e.message); }
await page.close(); await browser.disconnect();
