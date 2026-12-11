import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash, webcrypto} from 'node:crypto';
import vm from 'node:vm';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);
const script=scripts[0][1];
const digest=createHash('sha256').update(script).digest('base64');
assert.ok(html.includes("script-src 'sha256-"+digest+"'"));
for(const policy of ["default-src 'none'","connect-src 'none'","object-src 'none'","form-action 'none'","base-uri 'none'"])assert.ok(html.includes(policy));
assert.ok(!/script-src[^;]*unsafe-(inline|eval)/.test(html));
assert.ok(!/<script\s|<iframe\b|<form\b|<link\b|\bon\w+\s*=\s*['"]/i.test(html));
assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|eval|Function|sendBeacon)\s*\(/.test(script));
assert.ok(html.includes('id="prompt" maxlength="512"')&&html.includes('id="addr" maxlength="18"'));
new vm.Script(script);
const end=script.indexOf('const $=id=>');assert.ok(end>0);
const m=vm.runInNewContext(script.slice(0,end)+'\n({encode,decode,uniformAddress,randomSeed,fixedSeed,deBruijn,filter,textVector,features,opening,openingConfig})',{crypto:webcrypto});
const total=12n**16n;
for(const x of [0n,1n,9007199254740993n,total-1n])assert.equal(m.encode(m.decode(x)),x);
assert.throws(()=>m.decode(-1n));assert.throws(()=>m.decode(total));assert.throws(()=>m.encode(Array(16).fill(12)));
let calls=0;assert.equal(m.uniformAddress({getRandomValues(v){calls++;v[0]=calls===1?0xffffffff:0;v[1]=calls===1?0xffffffff:7;return v}}),7n);assert.equal(calls,2);
const count=200000,bins=Array(12).fill(0),seen=new Set();for(let i=0;i<count;i++){const x=m.uniformAddress();assert.ok(x>=0n&&x<total);const a=m.decode(x);assert.equal(m.encode(a),x);bins[a[0]]++;seen.add(x.toString())}
const chi=bins.reduce((s,x)=>s+(x-count/12)**2/(count/12),0);assert.ok(chi<45,'chi-square '+chi);
for(const [k,n] of [[2,3],[3,4],[12,3]]){const a=[...m.deBruijn(k,n)];assert.equal(a.length,k**n);const cyclic=a.concat(a.slice(0,n-1));assert.equal(new Set(a.map((_,i)=>cyclic.slice(i,i+n).join(','))).size,k**n)}
const folk=m.textVector('','Folk','Folk',0);let lo=0,hi=0;
for(let i=0;i<1000;i++){const s=m.randomSeed();const a=m.filter(s,folk,0,0),b=m.filter(s,folk,1,0);assert.equal(a.join(),s.base.join());assert.equal(b.length,16);assert.ok(b.every(p=>Number.isInteger(p)&&p>=0&&p<12));lo+=m.features(a,folk,0)[0];hi+=m.features(b,folk,0)[0]}
assert.ok(lo/1000>.55&&lo/1000<.62);assert.ok(hi/1000>.97);
const v=m.textVector('celestial jazz folk','Folk','Jazz',.5);assert.ok(v.hits.some(x=>x.startsWith('Jazz')));assert.ok(v.hits.some(x=>x.startsWith('Luminous')));
assert.ok(m.textVector('unmappedword','Folk','Jazz',.5).unknown);
assert.equal(m.opening.length,4);for(const s of m.opening)assert.equal(m.filter(s,v,.8,2).join(),m.filter(s,v,.8,2).join());
console.log(JSON.stringify({draws:count,unique:seen.size,chiSquare:chi,rawScaleFit:lo/1000,filteredScaleFit:hi/1000,checks:'passed'}));
