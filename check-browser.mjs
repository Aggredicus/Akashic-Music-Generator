import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,ms=15000){const end=Date.now()+ms;let last;while(Date.now()<end){try{last=await f();if(last)return last}catch(e){last=e}await sleep(80)}throw Error('Timed out: '+String(last))}
const chrome=process.env.CHROME_BIN||['google-chrome','chromium','chromium-browser'].find(c=>spawnSync('which',[c]).status===0);
assert.ok(chrome,'Chromium executable required');
assert.equal(typeof WebSocket,'function','Node 22 or Node 20 with experimental WebSocket required');
const dir=await mkdtemp(join(tmpdir(),'akashic-test-'));
const child=spawn(chrome,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
let ws;
try{
const port=await until(async()=>Number((await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]));
const target=await until(async()=>(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page'));
ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
let seq=0;const pending=new Map(),exceptions=[],requests=[];
ws.addEventListener('message',e=>{const p=JSON.parse(e.data);if(p.id){const r=pending.get(p.id);if(r){pending.delete(p.id);p.error?r.no(Error(p.error.message)):r.ok(p.result)}}else if(p.method==='Runtime.exceptionThrown')exceptions.push(p.params.exceptionDetails.text);else if(p.method==='Network.requestWillBeSent')requests.push(p.params.request.url)});
function cdp(method,params={}){return new Promise((ok,no)=>{const id=++seq;pending.set(id,{ok,no});ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(pending.delete(id))no(Error('CDP timeout '+method))},30000).unref()})}
async function js(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
await cdp('Runtime.enable');await cdp('Network.enable');await cdp('Page.enable');await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
await cdp('Page.navigate',{url:pathToFileURL(resolve('index.html')).href});
await until(()=>js('!!window.atlas?.conductor'));
await js("document.getElementById('conStart').click()");
await until(()=>js("window.atlas.conductor.state().mode==='live' && window.atlas.conductor.state().notes>=3"));
await js("document.getElementById('conMessage').value='bright folk; bpm=120'; document.getElementById('conSend').click(); document.getElementById('conMessage').value='calm jazz; key=F#; bpm=120; <img src=x onerror=alert(1)>'; document.getElementById('conSend').click()");
await until(()=>js("window.atlas.conductor.score().notes.filter(n=>n.cue===2).length>=6"));
await js("document.getElementById('conListen').value='peaceful calm folk'; document.getElementById('conListen').dispatchEvent(new Event('input'));document.getElementById('conReview').click();document.getElementById('conTrain').click()");
assert.equal(await js("window.atlas.conductor.state().trained"),1);
await js("document.getElementById('conBlind').checked=true");
assert.equal(await js("getComputedStyle(document.getElementById('conDelta')).display"),'none');
await js("document.getElementById('conBlind').checked=false");
assert.equal(await js("document.querySelectorAll('#conLog img').length"),0);
await js("document.getElementById('conStop').click()");
const score=await js("window.atlas.conductor.score()");
assert.equal(score.cues.length,3);assert.equal(score.cues[1].step,score.cues[2].step);assert.equal(score.cues[2].c.key,6);assert.ok(score.notes.every(n=>Number.isInteger(n.p)));assert.equal(score.reviews.length,1);
await js("document.getElementById('conJSON').click()");
await until(async()=> (await readdir(dir)).includes('akashic-session.json'));
assert.deepEqual(JSON.parse(await readFile(join(dir,'akashic-session.json'),'utf8')),score);
const comparison=await js("(async()=>{const s=window.atlas.conductor.score(),a=await conRenderScore(s),b=await conRenderScore(s);let diff=0,peak=0;for(let c=0;c<a.numberOfChannels;c++){const x=a.getChannelData(c),y=b.getChannelData(c);for(let i=0;i<x.length;i++){diff=Math.max(diff,Math.abs(x[i]-y[i]));peak=Math.max(peak,Math.abs(x[i]));}}return {diff,peak,length:a.length,rate:a.sampleRate}})()");
assert.ok(comparison.diff<=1e-6&&comparison.peak>0&&comparison.peak<1&&comparison.rate===44100);
await js("document.getElementById('conWAV').click()");
await until(async()=> (await readdir(dir)).includes('akashic-session.wav'),30000);
const wav=await readFile(join(dir,'akashic-session.wav'));assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.toString('ascii',8,12),'WAVE');assert.equal(wav.readUInt32LE(24),44100);assert.equal(wav.readUInt16LE(22),2);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)),'Unexpected external network request');
console.log(JSON.stringify({browser:'passed',notes:score.notes.length,cues:score.cues.length,trained:1,offlineRender:comparison,wavBytes:wav.length,externalRequests:0}));
}finally{ws?.close();child.kill();await sleep(200);await rm(dir,{recursive:true,force:true,maxRetries:5}).catch(()=>{})}
