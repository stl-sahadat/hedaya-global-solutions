import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage(); await p.setViewport({width:1440,height:900}); await p.setCacheEnabled(false);
let rsc=0, done=0, failed=0;
p.on('request', r=>{ if(r.url().includes('_rsc=')) rsc++; });
p.on('requestfinished', r=>{ if(r.url().includes('_rsc=')) done++; });
p.on('requestfailed', r=>{ if(r.url().includes('_rsc=')) failed++; });
const errs=[]; p.on('pageerror', e=>errs.push(e.message.slice(0,90)));
await p.goto('http://localhost:4173/', {waitUntil:'domcontentloaded', timeout:45000});
await new Promise(r=>setTimeout(r,8000));
console.log({rsc, done, failed, errs: errs.slice(0,2)});
// navigation test
await p.evaluate(()=>{ window.__ctx = 1; });
await p.evaluate(()=>{ const a=[...document.querySelectorAll('a[href="/team"]')][0]; a && a.click(); });
await new Promise(r=>setTimeout(r,4000));
console.log('after click', await p.evaluate(()=>({path:location.pathname, same:!!window.__ctx, h1:document.querySelector('h1')?.innerText?.slice(0,40)})));
console.log('errs2', errs.slice(0,2));
await p.close(); await b.disconnect();
