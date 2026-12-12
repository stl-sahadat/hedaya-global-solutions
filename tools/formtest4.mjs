import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage(); await p.setViewport({width:1440,height:900}); await p.setCacheEnabled(false);
const errs=[]; p.on('pageerror', e=>errs.push(e.message.slice(0,100)));
await p.goto('http://127.0.0.1:4174/', {waitUntil:'domcontentloaded', timeout:45000}).catch(()=>{});
await new Promise(r=>setTimeout(r,2500));
const email = await p.$('#dreamit-form input[type=email]');
await email.click();
await p.keyboard.type('local2@test.dev');
await new Promise(r=>setTimeout(r,6000));
const st = await p.evaluate(()=>{ const btn=document.querySelector('#dreamit-form button[type=submit]'); return {disabled:btn.disabled}; });
console.log('button', JSON.stringify(st));
if (!st.disabled) {
  await p.evaluate(()=>document.querySelector('#dreamit-form button[type=submit]').click());
  await new Promise(r=>setTimeout(r,3000));
  const ok = await p.evaluate(()=>/Subscription successful|Subscribed/i.test(document.body.innerText));
  console.log('success toast:', ok);
}
console.log('errors', errs.slice(0,3));
await p.close(); await b.disconnect();
