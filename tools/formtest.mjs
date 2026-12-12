import puppeteer from 'puppeteer-core';
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 }); await p.setCacheEnabled(false);
const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
await p.goto('http://127.0.0.1:4174/', { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(e => console.log('nav', e.message));
await new Promise(r => setTimeout(r, 3500));
const info = await p.evaluate(() => {
  const f = document.querySelector('#dreamit-form');
  const btn = f && f.querySelector('button[type=submit]');
  return { form: !!f, disabled: btn ? btn.disabled : null, inputs: f ? [...f.querySelectorAll('input')].map(i => i.type + ':' + i.name) : [] };
});
console.log('newsletter form', JSON.stringify(info));
if (info.form) {
  await p.evaluate(() => {
    const f = document.querySelector('#dreamit-form');
    const email = f.querySelector('input[type=email]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(email, 'local@test.dev');
    email.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => document.querySelector('#dreamit-form button[type=submit]').click());
  await new Promise(r => setTimeout(r, 2500));
  const toast = await p.evaluate(() => {
    const t = document.body.innerText;
    return { success: /Subscription successful|Subscribed/i.test(t), snippet: t.slice(0, 0) };
  });
  console.log('submit result', JSON.stringify(toast));
}
console.log('errors', errs.slice(0, 3));
await p.close(); await b.disconnect();
