// Render verification: compare DOM text, requests, console between remote and local.
// usage: node verify.mjs <remoteUrl> <localUrl> <outName>
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const [remoteUrl, localUrl, outName] = process.argv.slice(2);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTDIR = path.join(ROOT, 'shots', 'verify');
fs.mkdirSync(OUTDIR, { recursive: true });

const ver = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const browser = await puppeteer.connect({ browserWSEndpoint: ver.webSocketDebuggerUrl, defaultViewport: null });

async function snap(url, label) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.setCacheEnabled(false);
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  const errors = [], failed = [], consoleMsgs = [];
  page.on('console', m => { if (m.type() === 'error') consoleMsgs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  page.on('requestfailed', r => failed.push({ url: r.url().slice(0, 200), err: r.failure()?.errorText }));
  page.on('response', r => { if (r.status() >= 400) failed.push({ url: r.url().slice(0, 200), status: r.status() }); });
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
  } catch (e) {
    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); } catch {}
  }
  await new Promise(r => setTimeout(r, 2500));
  try {
    await page.evaluate(async () => {
      const step = Math.round(window.innerHeight * 0.85);
      const max = Math.min(document.body.scrollHeight, 20000);
      for (let y = 0; y < max; y += step) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 100)); }
      window.scrollTo(0, 0);
    });
    await new Promise(r => setTimeout(r, 1200));
  } catch {}
  const info = await page.evaluate(() => {
    const text = (document.body.innerText || '').replace(/\s+/g, ' ').trim();
    const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
    const imgs = [...document.querySelectorAll('img')].map(i => ({ src: i.currentSrc || i.src, w: i.naturalWidth, h: i.naturalHeight }));
    const styles = [...document.styleSheets].length;
    return {
      title: document.title,
      textLen: text.length,
      textHash: [...text].reduce((h, c) => ((h * 31 + c.charCodeAt(0)) | 0), 0),
      textSample: text.slice(0, 600),
      nodes: document.querySelectorAll('*').length,
      links: links.length,
      imgs: imgs.length,
      brokenImgs: imgs.filter(i => i.w === 0).length,
      imgSrcs: imgs.slice(0, 5).map(i => i.src),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyFont: getComputedStyle(document.body).fontFamily,
      h1: [...document.querySelectorAll('h1')].map(h => h.innerText.trim()).slice(0, 3),
      styleSheets: styles,
      docHeight: document.body.scrollHeight
    };
  }).catch(e => ({ error: String(e) }));
  const file = path.join(OUTDIR, `${outName}-${label}.png`);
  try { await page.screenshot({ path: file, fullPage: true, captureBeyondViewport: true }); } catch {}
  await page.close();
  return { url, ...info, consoleErrors: consoleMsgs.slice(0, 8), pageErrors: errors.slice(0, 5), failedRequests: failed.slice(0, 12), failedCount: failed.length, screenshot: file };
}

const [remote, local] = await Promise.all([snap(remoteUrl, 'remote'), snap(localUrl, 'local')]);
const result = { remote, local };
fs.writeFileSync(path.join(OUTDIR, `${outName}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify({
  remote: { title: remote.title, textLen: remote.textLen, nodes: remote.nodes, imgs: remote.imgs, broken: remote.brokenImgs, errors: remote.pageErrors.length, failed: remote.failedCount },
  local: { title: local.title, textLen: local.textLen, nodes: local.nodes, imgs: local.imgs, broken: local.brokenImgs, errors: local.pageErrors.length, failed: local.failedCount },
  textHashEqual: remote.textHash === local.textHash,
  failedSample: local.failedRequests
}, null, 1));
await browser.disconnect();
