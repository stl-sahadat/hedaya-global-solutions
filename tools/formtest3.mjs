import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage(); await p.setViewport({width:1440,height:900}); await p.setCacheEnabled(false);
const logs=[]; p.on('console', m=>{ if(m.type()==='error') logs.push(m.text().slice(0,140)); });
p.on('pageerror', e=>logs.push('ERR '+e.message.slice(0,120)));
await p.goto('http://127.0.0.1:4174/', {waitUntil:'domcontentloaded', timeout:45000}).catch(()=>{});
await new Promise(r=>setTimeout(r,2500));
const el = await p.$('#dreamit-form input[type=email]');
await el.click();
await new Promise(r=>setTimeout(r,5000));
const st = await p.evaluate(()=>{
  const f=document.querySelector('#dreamit-form'); const btn=f.querySelector('button[type=submit]');
  return { disabled: btn.disabled, widget: !!document.querySelector('#dreamit-form iframe'), turnstile: typeof window.turnstile };
});
console.log('state', JSON.stringify(st));
console.log('logs', logs.slice(0,4));
await p.close(); await b.disconnect();
