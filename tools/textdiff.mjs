import puppeteer from 'puppeteer-core';
const [aUrl, bUrl] = process.argv.slice(2);
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
async function text(url) {
  const p = await b.newPage(); await p.setViewport({width:1440,height:900}); await p.setCacheEnabled(false);
  await p.goto(url, {waitUntil:'domcontentloaded', timeout:45000}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3000));
  const t = await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').trim());
  await p.close(); return t;
}
const [A,B] = [await text(aUrl), await text(bUrl)];
console.log('lens', A.length, B.length);
const aw = A.split(' '), bw = B.split(' ');
let i=0; while (i<Math.min(aw.length,bw.length) && aw[i]===bw[i]) i++;
console.log('first diff at word', i);
console.log('remote:', aw.slice(Math.max(0,i-8), i+16).join(' '));
console.log('local :', bw.slice(Math.max(0,i-8), i+16).join(' '));
await b.disconnect();
