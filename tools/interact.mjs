import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 }); await p.setCacheEnabled(false);
const errs = [];
p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
await p.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle2', timeout: 45000 }).catch(e => console.log('nav', e.message));
await new Promise(r => setTimeout(r, 2500));
// mark the JS context so a full reload is detectable
await p.evaluate(() => { window.__sameContext = true; });
const before = await p.evaluate(() => location.pathname);
const links = await p.evaluate(() => [...document.querySelectorAll('header a[href], nav a[href]')].map(a => ({ t: a.innerText.trim(), h: a.getAttribute('href') })).filter(x => x.t).slice(0, 12));
console.log('nav links', JSON.stringify(links));
const target = links.find(l => l.h === '/contact') || links.find(l => l.h && l.h.startsWith('/') && l.h !== '/');
if (target) {
  await Promise.all([
    p.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {}),
    p.evaluate((h) => { const a = [...document.querySelectorAll('a[href]')].find(x => x.getAttribute('href') === h); a && a.click(); }, target.h)
  ]);
  await new Promise(r => setTimeout(r, 2500));
  const after = await p.evaluate(() => ({ path: location.pathname, sameCtx: !!window.__sameContext, h1: document.querySelector('h1')?.innerText?.slice(0,80) }));
  console.log('clicked', target.h, '->', JSON.stringify(after));
}
console.log('errors', errs.slice(0, 3));
await p.close(); await b.disconnect();
