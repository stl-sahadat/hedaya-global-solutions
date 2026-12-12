import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage();
await p.setViewport({width:1440,height:900});
await p.setCacheEnabled(false);
p.on('response', async r => {
  const ct = (r.headers()['content-type']||'');
  const rt = r.request().resourceType();
  if (rt === 'script' || ct.includes('octet-stream')) console.log(rt, r.status(), ct, r.url().slice(0,160));
});
p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text().slice(0,200)); });
await p.goto(process.argv[2], {waitUntil:'networkidle2', timeout:45000}).catch(e=>console.log('nav',e.message));
await new Promise(r=>setTimeout(r,2500));
await p.close(); await b.disconnect();
