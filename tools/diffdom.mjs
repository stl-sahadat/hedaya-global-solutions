import puppeteer from 'puppeteer-core';
const [remote, local] = process.argv.slice(2);
const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const b = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });
async function grab(url) {
  const p = await b.newPage();
  await p.setViewport({width:1440,height:900});
  await p.setCacheEnabled(false);
  await p.goto(url, {waitUntil:'networkidle2', timeout:45000}).catch(()=>{});
  await new Promise(r=>setTimeout(r,3000));
  const data = await p.evaluate(() => {
    const counts = {};
    for (const el of document.querySelectorAll('body *')) {
      const k = el.tagName.toLowerCase();
      counts[k] = (counts[k]||0)+1;
    }
    const classes = {};
    for (const el of document.querySelectorAll('[class]')) for (const c of el.classList) classes[c]=(classes[c]||0)+1;
    return { counts, classes, html: document.body.innerHTML.length };
  });
  await p.close();
  return data;
}
const [r,l] = [await grab(remote), await grab(local)];
const diffs = [];
for (const k of new Set([...Object.keys(r.counts), ...Object.keys(l.counts)])) if ((r.counts[k]||0)!==(l.counts[k]||0)) diffs.push([k, r.counts[k]||0, l.counts[k]||0]);
const cdiffs = [];
for (const k of new Set([...Object.keys(r.classes), ...Object.keys(l.classes)])) if ((r.classes[k]||0)!==(l.classes[k]||0)) cdiffs.push([k, r.classes[k]||0, l.classes[k]||0]);
console.log('htmlLen', r.html, l.html);
console.log('tag diffs', JSON.stringify(diffs.slice(0,40)));
console.log('class diffs', JSON.stringify(cdiffs.slice(0,60)));
await b.disconnect();
