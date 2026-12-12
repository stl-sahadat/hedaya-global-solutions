import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage(); await p.setViewport({width:1440,height:900}); await p.setCacheEnabled(false);
const errs=[]; p.on('pageerror', e=>errs.push(e.message.slice(0,100)));
await p.goto('http://127.0.0.1:4173/mvp-cost-calculator', {waitUntil:'domcontentloaded', timeout:45000}).catch(()=>{});
await new Promise(r=>setTimeout(r,3000));
const before = await p.evaluate(()=>document.body.innerText.match(/\$[\d,]+/g)?.slice(0,6) || []);
const inputs = await p.evaluate(()=>[...document.querySelectorAll('input,select,button')].slice(0,12).map(e=>e.tagName+':'+(e.type||'')+':'+(e.name||'')+':'+(e.innerText||'').slice(0,20)));
console.log('before', JSON.stringify(before));
console.log('controls', JSON.stringify(inputs));
// try selecting a service / clicking a card
const clicked = await p.evaluate(()=>{
  const cands=[...document.querySelectorAll('button, [role=button], label, input[type=radio], input[type=checkbox]')];
  const c=cands.find(x=>/web|app|ai|design/i.test(x.innerText||x.name||''));
  if(c){c.click(); return (c.innerText||c.name||'').slice(0,40);} return null;
});
await new Promise(r=>setTimeout(r,1200));
const after = await p.evaluate(()=>document.body.innerText.match(/\$[\d,]+/g)?.slice(0,6) || []);
console.log('clicked', JSON.stringify(clicked), 'after', JSON.stringify(after), 'errors', errs.slice(0,2));
// 404 check
const r = await p.goto('http://127.0.0.1:4173/definitely-not-a-page', {waitUntil:'domcontentloaded'}).catch(()=>null);
console.log('404 status', r && r.status(), 'has 404 text', await p.evaluate(()=>/404|not found/i.test(document.body.innerText)).catch(()=>false));
await p.close(); await b.disconnect();
