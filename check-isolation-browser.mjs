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

const {createServer}=await import('node:http'),{writeFile}=await import('node:fs/promises');
const allowed=new Set(['isolation.html','src/atlas-core.js','src/song-engine.js','src/isolation-engine.js','src/isolation-ui.js']);const server=createServer(async(req,res)=>{const p=(req.url||'').slice(1);if(!allowed.has(p)){res.writeHead(404).end();return}try{res.writeHead(200,{'Content-Type':p.endsWith('.js')?'text/javascript':'text/html'});res.end(await readFile(resolve(p)))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{
await cdp('Page.navigate',{url:origin+'/isolation.html'});await until(()=>js('!!window.isolation'));
const rate=16000,n=rate*2,env=i=>Math.min(1,i/500,(n-i)/500);
const a=Float32Array.from({length:n},(_,i)=>env(i)*.18*[1,.16,.08,.04,.02].reduce((s,h,j)=>s+h*Math.sin(2*Math.PI*220*(j+1)*i/rate),0)),b=Float32Array.from({length:n},(_,i)=>env(i)*.12*[1,.12,.64,.08,.30,.05,.16].reduce((s,h,j)=>s+h*Math.sin(2*Math.PI*329.62756*(j+1)*i/rate+.4),0));
const wav=x=>{const w=Buffer.alloc(44+x.length*2);w.write('RIFF');w.writeUInt32LE(w.length-8,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(rate,24);w.writeUInt32LE(rate*2,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(x.length*2,40);for(let i=0;i<x.length;i++)w.writeInt16LE(Math.round(x[i]*32767),44+i*2);return w};
const paths=['reference-a.wav','reference-b.wav','isolation-mix.wav'].map(s=>join(dir,s));for(const [i,x] of [a,b,Float32Array.from(a,(v,j)=>v+b[j])].entries())await writeFile(paths[i],wav(x));
async function file(id,path){const root=await cdp('DOM.getDocument'),field=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector:'#'+id});await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[path]})}
for(let i=0;i<2;i++){await file('refFile',paths[i]);await js("document.getElementById('refName').value='Reference "+(i+1)+"';document.getElementById('refPitch').value='"+(i?64:57)+"';document.getElementById('learn').click()");await until(()=>js("!window.isolation.state().busy&&window.isolation.state().profiles.length==="+(i+1)))}
await file('mix',paths[2]);await js("document.getElementById('scan').click()");await until(()=>js("!window.isolation.state().busy&&window.isolation.state().candidates.length>0"));
await js("document.getElementById('run').click()");await until(()=>js("!window.isolation.state().busy&&!!window.isolation.state().result"),30000);assert.deepEqual(await js("window.isolation.state().result.notes"),[1,1]);
await js("document.getElementById('allMidi').click();document.getElementById('bundle').click();[...document.querySelectorAll('#output button')].find(b=>b.textContent==='WAV').click()");
await until(async()=>{const f=await readdir(dir);return ['akashic-isolated-tracks.mid','akashic-isolated-score.json','Reference-1.wav'].every(n=>f.includes(n))});
const midi=await readFile(join(dir,'akashic-isolated-tracks.mid'));assert.equal(midi.toString('ascii',0,4),'MThd');assert.equal(midi.readUInt16BE(10),3);const bundle=JSON.parse(await readFile(join(dir,'akashic-isolated-score.json'),'utf8'));assert.deepEqual(bundle.tracks.map(t=>t.notes.map(n=>n.midi)),[[57],[64]]);assert.equal((await readFile(join(dir,'Reference-1.wav')).then(b=>b.toString('ascii',0,4))),'RIFF');
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)||u.startsWith(origin+'/')));
console.log(JSON.stringify({isolationBrowser:'passed',referenceLearning:true,clustering:true,individualStems:true,midi:true,bundle:true,externalRequests:0}));
}finally{server.close()}
}finally{ws?.close();child.kill();await rm(dir,{recursive:true,force:true,maxRetries:5})}
