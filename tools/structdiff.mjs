import fs from 'node:fs';
import * as cheerio from 'cheerio';
const [a, b] = process.argv.slice(2);
const A = cheerio.load(fs.readFileSync(a, 'utf8'));
const B = cheerio.load(fs.readFileSync(b, 'utf8'));
function sig($, el) {
  const attrs = (el.attribs ? Object.entries(el.attribs) : []).filter(([k]) => !['style','class'].includes(k)).map(([k,v])=>`${k}=${v}`).sort().join(' ');
  const cls = (el.attribs?.class || '').split(/\s+/).filter(Boolean).sort().join('.');
  return `${el.tagName}#${(el.attribs?.id||'')}.${cls}[${attrs}]`;
}
function walk($, root, out, depth=0) {
  for (const el of $(root).children().toArray()) {
    out.push('  '.repeat(depth) + sig($, el));
    walk($, el, out, depth+1);
  }
}
const la=[], lb=[];
walk(A, 'body', la); walk(B, 'body', lb);
const setA = new Map(), setB = new Map();
for (const l of la) setA.set(l, (setA.get(l)||0)+1);
for (const l of lb) setB.set(l, (setB.get(l)||0)+1);
const onlyA=[], onlyB=[];
for (const [k,v] of setA) if ((setB.get(k)||0) !== v) onlyA.push([k, v, setB.get(k)||0]);
for (const [k,v] of setB) if ((setA.get(k)||0) !== v) onlyB.push([k, v, setA.get(k)||0]);
console.log('lines', la.length, lb.length);
console.log('only/changed in server:', JSON.stringify(onlyA.slice(0,15), null, 1));
console.log('only/changed in hydrated:', JSON.stringify(onlyB.slice(0,15), null, 1));
