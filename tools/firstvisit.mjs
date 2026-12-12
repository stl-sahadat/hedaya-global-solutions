import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
for (const url of ['http://localhost:4173/', 'http://localhost:4174/']) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const errs = [], failed = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 110)));
  p.on('response', r => { if (r.status() >= 400 && !r.url().includes('cdn-cgi') && !r.url().includes('_rsc=')) failed.push(r.status() + ' ' + r.url().slice(0, 90)); });
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(e => errs.push('NAV:' + e.message.slice(0, 60)));
  const ms = Date.now() - t0;
  await new Promise(r => setTimeout(r, 2500));
  const info = await p.evaluate(() => ({ title: document.title, h1: document.querySelector('h1')?.innerText?.slice(0, 60), text: document.body.innerText.length, imgs: document.querySelectorAll('img').length }));
  console.log(url, JSON.stringify(info), 'load_ms=' + ms, 'errors=' + errs.length, 'failed=' + failed.length, failed.slice(0, 3));
  await ctx.close();
}
await b.disconnect();
