import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
for (const url of ['https://careguidebd.com/dashboard/', 'https://hgspro.com/admin/login']) {
  const p = await b.newPage(); await p.setViewport({width:1440,height:900});
  const reqs = [];
  p.on('response', r => { const u=r.url(); if (u.includes('/_next/static/chunks/')) reqs.push(u.split('/').pop()); });
  const errs=[]; p.on('pageerror', e=>errs.push(e.message.slice(0,80)));
  await p.goto(url, {waitUntil:'domcontentloaded', timeout:45000}).catch(e=>console.log('nav', e.message.slice(0,60)));
  await new Promise(r=>setTimeout(r,4000));
  const info = await p.evaluate(()=>({ url: location.href, title: document.title, text: (document.body.innerText||'').replace(/\s+/g,' ').slice(0,400), nodes: document.querySelectorAll('*').length }));
  console.log('===', url, '===');
  console.log(JSON.stringify(info, null, 1));
  console.log('chunks', [...new Set(reqs)].slice(0, 20));
  console.log('errs', errs.slice(0,2));
  await p.close();
}
await b.disconnect();
