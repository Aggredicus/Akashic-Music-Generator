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
await until(()=>js('!!window.atlas?.song'));
assert.equal(await js("window.atlas.studio.state().workspace"),'library');
// Inspect every page at five common viewport sizes.
const studioViewportChecks=[];
for(const [width,height] of [[997,448],[390,844],[360,640],[844,390],[1440,900]]){
 await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
 await sleep(100);
 const result=await js(`(()=>{const required={perform:['studioPad','studioAxisX','studioAxisY','studioModReset','prompt','studioWonder','studioGuide'],shape:['styleA','styleB','mix','harmony','key','tempo','volume'],conduct:['conSessions','conName','conRename','conDelete','conJournalPrev','conJournalNext','conStart','conStop','conMessage','conSend','conListen','conReview','conJSON','conWAV','conMidiAll','conBlind'],library:['demoSelect','coverSelect','demoSound','demoPlay','demoMidiAll','demoWav','songUploadJump','songPerform'],import:['songUpload','songMethod','songStart','songDuration','songAnalyze','songCancel','songPreview','songAdvanced','songBundle','songSaveBundle','songSensitivity','songVoices'],transcribe:['ltSource','ltStart','ltStop','ltSetup','ltMidi','ltJson','ltPerform','ltFile','ltSensitivity','ltVoices','ltReturn'],explore:['addr','prefix','radar'],council:['ccStart','ccLearned','ccImport'],garden:['evStart','evGrow','evImport'],learn:['rlCapture','rlFit','rlExport']};const problems=[],counts={};for(const [workspace,ids] of Object.entries(required)){window.atlas.studio.show(workspace);const seen=new Set(),pages=window.atlas.studio.state().count;counts[workspace]=pages;for(let i=0;i<pages;i++){const page=document.getElementById('studioPage');page.value=String(i);page.dispatchEvent(new Event('change'));const bottom=document.getElementById('studioPager').getBoundingClientRect().top;for(const el of document.querySelectorAll('main .panel button,main .panel input,main .panel select,main .panel textarea,main .panel svg,main .panel [tabindex="0"]')){const r=el.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue;if(el.id)seen.add(el.id);if(r.bottom>bottom+1||r.left< -1||r.right>innerWidth+1)problems.push(workspace+':'+i+':'+(el.id||el.textContent.slice(0,12))+':'+Math.round(r.bottom)+'>'+Math.round(bottom))}if(document.scrollingElement.scrollHeight>innerHeight+2||document.scrollingElement.scrollWidth>innerWidth+2)problems.push(workspace+':document overflow')}for(const id of ids)if(!seen.has(id))problems.push(workspace+':unreachable '+id)}window.atlas.studio.show('perform');return{counts,problems}})()`);
 assert.deepEqual(result.problems,[],width+'x'+height+' studio layout');studioViewportChecks.push({width,height,pages:result.counts});
}

const dockChecks=[];
for(const [width,height] of [[997,448],[390,844],[360,640],[844,390],[1440,900]]){
 await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await sleep(80);
 const data=await js(`(()=>{const problems=[],workspaces=['library','import','transcribe','shape','conduct','explore','council','garden','learn'];window.atlas.studio.show('library');const toggle=document.getElementById('studioDockToggle');if(toggle.getAttribute('aria-pressed')!=='true')toggle.click();for(const w of workspaces){window.atlas.studio.show(w);const pad=document.getElementById('studioPad'),dock=document.getElementById('studioDock'),r=pad.getBoundingClientRect(),p=dock.getBoundingClientRect();if(!window.atlas.studio.state().padOpen||pad.closest('aside')!==dock||r.width<40||r.height<40||r.bottom>innerHeight||r.right>innerWidth)problems.push(w+':pad hidden or clipped');const pages=window.atlas.studio.state().count;for(let i=0;i<pages;i++){const page=document.getElementById('studioPage');page.value=String(i);page.dispatchEvent(new Event('change'));const bottom=Math.min(document.getElementById('studioPager').getBoundingClientRect().top,innerWidth<700?p.top:Infinity);const right=innerWidth>=700?p.left:innerWidth;for(const e of document.querySelectorAll('main .panel button,main .panel input,main .panel select,main .panel textarea,main .panel svg')){const q=e.getBoundingClientRect();if(!q.width||!q.height||getComputedStyle(e).visibility==='hidden')continue;if(q.bottom>bottom+2||q.right>right+2||q.left< -1)problems.push(w+':'+i+':'+(e.id||e.textContent.slice(0,12))+' clipped')}if(document.scrollingElement.scrollHeight>innerHeight+2||document.scrollingElement.scrollWidth>innerWidth+2)problems.push(w+':document overflow')}}toggle.click();window.atlas.studio.show('perform');if(document.getElementById('studioPad').closest('aside'))problems.push('Perform pad not restored');return {problems,workspaces:workspaces.length}})()`);
 assert.deepEqual(data.problems,[],width+'x'+height+' shared dock layout');dockChecks.push({width,height,workspaces:data.workspaces});
}
console.log(JSON.stringify({sharedDockLayout:'passed',viewports:dockChecks}));

await js("window.atlas.studio.show('perform');document.getElementById('studioNew').click();document.getElementById('prompt').value='wisdom calm';document.getElementById('prompt').dispatchEvent(new Event('input'));studioTransport()");
await js("document.getElementById('studioAxisX').value='word:wisdom';document.getElementById('studioAxisX').dispatchEvent(new Event('change'));document.getElementById('studioAxisY').value='word:calm';document.getElementById('studioAxisY').dispatchEvent(new Event('change'));studioSet(.9,.1,true)");
const ax=await js("window.atlas.studio.axes()");assert.equal(ax.x,'word:wisdom');assert.equal(ax.y,'word:calm');assert.deepEqual(ax.config.fx.words,[['wisdom',1.8],['calm',.2]]);
await js("window.atlas.studio.show('learn');document.getElementById('studioDockToggle').click();document.getElementById('studioAxisX').value='backing';document.getElementById('studioAxisX').dispatchEvent(new Event('change'));document.getElementById('studioAxisY').value='tension';document.getElementById('studioAxisY').dispatchEvent(new Event('change'));studioSet(.2,.8,true)");
const fx=await js("window.atlas.studio.axes().config.fx");assert.equal(fx.backing,.2);assert.equal(fx.tension,.8);assert.deepEqual(fx.words,ax.config.fx.words);
await js("document.getElementById('studioModReset').click();document.getElementById('studioAxisX').value='mix';document.getElementById('studioAxisX').dispatchEvent(new Event('change'));document.getElementById('studioAxisY').value='h';document.getElementById('studioAxisY').dispatchEvent(new Event('change'));document.getElementById('studioDockToggle').click();window.atlas.studio.show('perform')");
console.log(JSON.stringify({axisMappingBrowser:'passed',promptWeights:true,dockAssignment:true,reset:true}));


await cdp('Emulation.clearDeviceMetricsOverride');await sleep(100);
await js("window.atlas.studio.show('perform');document.getElementById('studioNew').click();document.getElementById('studioPlay').click()");
await until(()=>js("playing===true"));
const padBefore=await js("Number(document.getElementById('mix').value)");
await js("document.getElementById('studioPad').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))");
assert.equal(await js("Number(document.getElementById('mix').value)"),Math.max(0,padBefore-5));
await js("window.atlas.studio.show('library')");assert.equal(await js("playing"),true);await js("document.getElementById('studioStop').click()");assert.equal(await js("playing"),false);await js("window.atlas.studio.show('perform')");
console.log(JSON.stringify({studioBrowser:'passed',viewports:studioViewportChecks,keyboardPad:true,persistentTransport:true}));

{
await js("window.atlas.studio.show('library','demoSelect');document.getElementById('demoSelect').value='30';document.getElementById('demoSelect').dispatchEvent(new Event('change'));document.getElementById('songPerform').click()");
await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));
assert.equal(await js("window.atlas.studio.state().workspace"),'perform');
const before=await js("window.atlas.demos.state()");
await js("document.getElementById('studioPad').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));document.getElementById('studioCalm').click()");
await until(()=>js("window.atlas.demos.state().config.mix===.7&&window.atlas.demos.state().scheduled>0"));
const after=await js("window.atlas.demos.state()");assert.ok(after.playing&&after.config.h===.45&&after.config.bpm<before.config.bpm);
await js("window.atlas.studio.show('learn');document.getElementById('studioDockToggle').click()");
assert.equal(await js("window.atlas.studio.state().padOpen"),true);
const rect=await js("(()=>{const r=document.getElementById('studioPad').getBoundingClientRect();return{x:r.left+r.width*.25,y:r.top+r.height*.25}})()");
await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x,y:rect.y,button:'left',clickCount:1});
await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x,y:rect.y,button:'left',clickCount:1});
await until(()=>js("window.atlas.demos.state().playing&&Math.abs(window.atlas.demos.state().config.mix-.25)<.03&&Math.abs(window.atlas.demos.state().config.h-.75)<.03"));
await js("document.getElementById('studioDockToggle').click()");
await js("window.atlas.studio.show('shape','tempo');document.getElementById('tempo').value='120';document.getElementById('tempo').dispatchEvent(new Event('input'))");
await until(()=>js("window.atlas.demos.state().config.bpm===120"));
await js("document.getElementById('studioStop').click()");assert.equal(await js("window.atlas.demos.state().playing"),false);
await js("window.atlas.studio.show('perform');document.getElementById('studioNew').click()");
console.log(JSON.stringify({liveSongBrowser:'passed',persistentScore:true,style:true,backing:true,tempo:true}));
}


// Restore the original regression fixture after exercising the song-first workspace.
await js("songMode='atlas';loadOriginal();document.getElementById('mix').value='35';refresh()");
await js("document.getElementById('conStart').click()");
await until(()=>js("window.atlas.conductor.state().mode==='live' && window.atlas.conductor.state().notes>=3"));
await js("document.getElementById('conMessage').value='bright folk; bpm=120'; document.getElementById('conSend').click(); document.getElementById('conMessage').value='calm jazz; key=F#; bpm=120; <img src=x onerror=alert(1)>'; document.getElementById('conSend').click()");
try{await until(()=>js("window.atlas.conductor.score().notes.filter(n=>n.cue===2).length>=6"));}catch(e){console.error('Conductor diagnostic',await js("({status:document.getElementById('conStatus').textContent,state:window.atlas.conductor.state(),raw:conScore})"));throw e}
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

await js("document.getElementById('ccStart').click()");
await until(()=>js("window.atlas.council.state().ready"),30000);
const blind=await js("window.atlas.council.state()");assert.ok(blind.id&&blind.ready&&!blind.revealed);assert.equal(await js("window.atlas.council.report()"),null);
assert.equal(await js("document.getElementById('ccSetup').hidden"),true);
await js("document.getElementById('ccPacket').click();document.getElementById('ccWavA').click();document.getElementById('ccWavB').click()");
const stem='council-'+blind.id;
await until(async()=>{const files=await readdir(dir);return ['-blind.json','-A.wav','-B.wav'].every(x=>files.includes(stem+x))},30000);
const packet=JSON.parse(await readFile(join(dir,stem+'-blind.json'),'utf8'));
assert.deepEqual(Object.keys(packet.roles),['emotion','harmony','rhythm','engineering','culture','originality']);
assert.ok(!('baseline' in packet)&&!('clips' in packet)&&!('prompt' in packet));
for(const label of ['A','B']){const b=await readFile(join(dir,stem+'-'+label+'.wav'));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt32LE(24),44100)}
await js("document.getElementById('ccPlayA').click()");
await until(()=>js("!!ccSourceNode"));
await js("document.getElementById('ccStop').click()");
assert.equal(await js("!!ccSourceNode"),false);
// Synthetic reviewers exercise the UI, not musical quality or independence.
const mapping=await js("ccTrial.baseline");
const fixture={trial:blind.id,reviews:Object.keys(packet.roles).flatMap(role=>[0,1].map(clip=>({clip:clip?'B':'A',role,reviewer:'test-listener',source:'human',text:clip===mapping?'calm meditation':'luminous wisdom folk <img src=x onerror=alert(1)>',rating:clip===mapping?3:4,confidence:4})))};
await js("document.getElementById('ccBulk').value="+JSON.stringify(JSON.stringify(fixture))+";document.getElementById('ccBulkAdd').click()");
assert.equal(await js("window.atlas.council.state().reviewCount"),12);
await js("window.confirm=()=>true;document.getElementById('ccReveal').click()");
const revealed=await js("window.atlas.council.state()");
assert.ok(revealed.revealed&&revealed.results.audioPass&&revealed.results.eligible);
assert.equal(revealed.results.coverage,6);assert.equal(await js("document.querySelectorAll('#ccEvidence img').length"),0);
await js("document.getElementById('ccTrain').click()");
assert.equal(await js("window.atlas.conductor.state().trained"),3);
assert.ok(await js("window.atlas.council.report().trained"));
await js("document.getElementById('ccApply').click()");
assert.equal(await js("document.getElementById('status').textContent"),'Council challenger adopted · next performance uses matched settings');
assert.deepEqual(await js("window.atlas.conductor.score()"),score);
await js("document.getElementById('ccSave').click()");
await until(async()=> (await readdir(dir)).includes(stem+'-report.json'));
const report=JSON.parse(await readFile(join(dir,stem+'-report.json'),'utf8'));
assert.equal(report.reviews.length,12);assert.ok(report.measurements.every(x=>x.clipped===0));assert.ok(report.assessment.eligible);
await js("document.getElementById('rlCapture').click()");
assert.equal(await js("window.atlas.research.dataset().reports.length"),1);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({councilBrowser:'passed',syntheticRoles:revealed.results.coverage,syntheticReviews:report.reviews.length,realSignal:report.measurements,externalRequests:0}));


await js("document.getElementById('evStart').click()");
const garden=await js("window.atlas.evolution.archive()");assert.equal(garden.nodes.length,9);
assert.ok((await js("window.atlas.evolution.rankings()")).every(x=>x.objectives.length===4));
await js("document.getElementById('evParent').value='1';document.getElementById('evGrow').click()");
const grown=await js("window.atlas.evolution.archive()");assert.equal(grown.nodes.length,17);assert.equal(grown.nodes[9].parent,1);
await js("document.getElementById('evChild').value='9';document.getElementById('evTrial').click()");
await until(()=>js("window.atlas.council.state().ready && window.atlas.council.state().id!=="+JSON.stringify(blind.id)),30000);
const eid=await js("window.atlas.council.state().id");const ef={trial:eid,reviews:[{clip:'A',role:'emotion',reviewer:'evolution-fixture',source:'human',text:'calm meditation',rating:3,confidence:4},{clip:'B',role:'emotion',reviewer:'evolution-fixture',source:'human',text:'luminous hope',rating:4,confidence:4}]};
await js("document.getElementById('ccBulk').value="+JSON.stringify(JSON.stringify(ef))+";document.getElementById('ccBulkAdd').click();document.getElementById('ccReveal').click()");
assert.ok(await js("window.atlas.council.state().revealed"));
await js("document.getElementById('evCapture').click()");
const archived=await js("window.atlas.evolution.archive()");assert.equal(archived.evidence.length,1);assert.equal(archived.evidence[0].node,9);
await js("document.getElementById('evSave').click()");
await until(async()=> (await readdir(dir)).includes('akashic-genealogy.json'));
assert.deepEqual(JSON.parse(await readFile(join(dir,'akashic-genealogy.json'),'utf8')),archived);
assert.deepEqual(await js("window.atlas.conductor.score()"),score);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({evolutionBrowser:'passed',nodes:archived.nodes.length,archivedReports:archived.evidence.length,originalConductorPreserved:true,externalRequests:0}));


await js("document.getElementById('rlCapture').click();document.getElementById('rlCapture').click()");
assert.equal(await js("window.atlas.research.dataset().reports.length"),2);
await js("document.getElementById('rlFit').click()");
assert.equal(await js("window.atlas.research.summary().trainClips+window.atlas.research.summary().holdoutClips"),4);
await js("document.getElementById('rlAudio').click()");
assert.ok((await js("document.getElementById('rlSpectrum').textContent")).includes('centroid'));
const labData=await js("window.atlas.research.dataset()");
await js("document.getElementById('rlPersist').click()");
assert.equal(await js("JSON.parse(localStorage.getItem(RL_STORE)).reports.length"),2);
await js("document.getElementById('rlExport').click()");
await until(async()=> (await readdir(dir)).includes('akashic-research-dataset.json'));
assert.deepEqual(JSON.parse(await readFile(join(dir,'akashic-research-dataset.json'),'utf8')),labData);
await js("document.getElementById('rlClear').click()");
assert.equal(await js("window.atlas.research.dataset().reports.length"),0);
assert.equal(await js("localStorage.getItem(RL_STORE)"),null);
const doc=await cdp('DOM.getDocument');const field=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#rlImport'});
await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[join(dir,'akashic-research-dataset.json')]});
await until(()=>js("window.atlas.research.dataset().reports.length===2"));
assert.deepEqual(await js("window.atlas.research.dataset()"),labData);
assert.deepEqual(await js("window.atlas.conductor.score()"),score);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({researchBrowser:'passed',reports:2,persistence:true,import:true,realSpectra:true,externalRequests:0}));


{
assert.equal(await js("document.getElementById('demoSelect').options.length"),30);
const stats=[];
for(let id=1;id<=30;id++){
 const s=await js("(async()=>{const d=DEMOS["+String(id-1)+"],b=await demoRender(d);let peak=0,energy=0,clipped=0;for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);for(let i=0;i<a.length;i++){const x=a[i];if(!Number.isFinite(x))throw Error('Nonfinite demo sample');peak=Math.max(peak,Math.abs(x));energy+=x*x;clipped+=Math.abs(x)>=1}}return {id:d.id,peak,rms:Math.sqrt(energy/(b.length*2)),clipped,duration:b.duration}})()");
 assert.equal(s.id,id);assert.ok(s.peak>0&&s.peak<1&&s.rms>.001&&s.clipped===0);stats.push(s);
}
await js("document.getElementById('demoSelect').value='7';document.getElementById('demoSelect').dispatchEvent(new Event('change'));document.getElementById('demoPlay').click()");
await until(()=>js("window.atlas.demos.state().playing"),30000);
assert.ok((await js("document.getElementById('demoStatus').textContent")).includes('Bronze Rain'));
await js("document.getElementById('demoSelect').value='30';document.getElementById('demoSelect').dispatchEvent(new Event('change'))");
assert.equal(await js("window.atlas.demos.state().playing"),false);
await js("document.getElementById('demoPlay').click()");
await until(()=>js("window.atlas.demos.state().playing"),30000);
await js("document.getElementById('play').click()");
await until(()=>js("window.atlas.state().playing"));
assert.equal(await js("window.atlas.demos.state().playing"),false);
await js("document.getElementById('stop').click();document.getElementById('demoAtlas').click()");
const expected=await js("demoSeeds(DEMOS[29])[0].base");
assert.deepEqual(await js("window.atlas.state().phrase"),expected);
assert.equal(await js("window.atlas.state().config.h"),0);
await js("document.getElementById('demoWav').click()");
await until(async()=> (await readdir(dir)).includes('akashic-demo-30.wav'),30000);
const dw=await readFile(join(dir,'akashic-demo-30.wav'));assert.equal(dw.toString('ascii',0,4),'RIFF');assert.equal(dw.readUInt32LE(24),44100);
assert.deepEqual(await js("window.atlas.conductor.score()"),score);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({demoBrowser:'passed',tracks:stats.length,clippedSamples:stats.reduce((n,x)=>n+x.clipped,0),minRms:Math.min(...stats.map(x=>x.rms)),maxPeak:Math.max(...stats.map(x=>x.peak)),minSeconds:Math.min(...stats.map(x=>x.duration)),maxSeconds:Math.max(...stats.map(x=>x.duration)),dropdown:true,transportIsolation:true,atlasSeedTransfer:true,wavExport:true,externalRequests:0}));
}


{
assert.equal(await js("document.getElementById('coverSelect').options.length"),5);
for(const id of [31,32,33]){const r=await js("(async()=>{const b=await demoRender(COVERS["+String(id-31)+"]);let peak=0,sum=0;for(let ch=0;ch<2;ch++)for(const x of b.getChannelData(ch)){if(!Number.isFinite(x))throw Error('invalid');peak=Math.max(peak,Math.abs(x));sum+=x*x}return {peak,rms:Math.sqrt(sum/(b.length*2)),duration:b.duration}})()");assert.ok(r.peak<1&&r.rms>.001)}
await js("document.getElementById('coverSelect').value='31';document.getElementById('coverSelect').dispatchEvent(new Event('change'));document.getElementById('demoPlay').click()");
await until(()=>js("window.atlas.demos.state().playing"),30000);
assert.equal(await js("window.atlas.demos.selected()"),31);
await js("document.getElementById('demoStop').click();document.getElementById('demoWav').click()");
await until(async()=> (await readdir(dir)).includes('akashic-demo-31.wav'),30000);
await js("document.getElementById('demoSelect').value='1';document.getElementById('demoSelect').dispatchEvent(new Event('change'))");
assert.equal(await js("window.atlas.demos.selected()"),1);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({coverBrowser:'passed',arrangements:3,dropdown:true,wavExport:true,externalRequests:0}));
}


{
await js("document.getElementById('coverSelect').value='33';document.getElementById('coverSelect').dispatchEvent(new Event('change'))");
assert.equal(await js("document.getElementById('demoMidiPart').options.length"),3);
await js("document.getElementById('demoMidiAll').click();document.getElementById('demoMidiPart').value='Bass';document.getElementById('demoMidiOne').click()");
await until(async()=>{const a=await readdir(dir);return a.includes('akashic-demo-33-all.mid')&&a.includes('akashic-demo-33-bass.mid')},30000);
for(const [file,n] of [['akashic-demo-33-all.mid',4],['akashic-demo-33-bass.mid',2]]){const b=await readFile(join(dir,file));assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt16BE(10),n)}
await js("document.getElementById('conMidiAll').click();document.getElementById('conMidiPart').value='Lead';document.getElementById('conMidiOne').click()");
await until(async()=>{const a=await readdir(dir);return a.includes('akashic-session-all.mid')&&a.includes('akashic-session-lead.mid')},30000);
assert.equal((await readFile(join(dir,'akashic-session-lead.mid'))).readUInt16BE(10),2);
const comparison=await js("(async()=>{const stats=[];for(const enhanced of [false,true]){const b=await demoRender(COVERS[0],enhanced);let peak=0,s=0;for(let ch=0;ch<2;ch++)for(const x of b.getChannelData(ch)){if(!Number.isFinite(x))throw Error('nonfinite');peak=Math.max(peak,Math.abs(x));s+=x*x}stats.push({peak,rms:Math.sqrt(s/(2*b.length))})}return stats})()");
assert.ok(comparison.every(s=>s.peak<1&&s.rms>.001));assert.notEqual(comparison[0].rms,comparison[1].rms);
await js("document.getElementById('demoSound').value='legacy';document.getElementById('demoSound').dispatchEvent(new Event('change'))");assert.equal(await js("document.getElementById('demoSound').value"),'legacy');
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({midiBrowser:'passed',allTracks:true,soloTrack:true,conductorExport:true,engineComparison:comparison,externalRequests:0}));
}


{
await js("document.getElementById('coverSelect').value='34';document.getElementById('coverSelect').dispatchEvent(new Event('change'));document.getElementById('demoSound').value='resonant';document.getElementById('demoSound').dispatchEvent(new Event('change'))");
assert.equal(await js("window.atlas.demos.selected()"),34);
assert.equal(await js("document.getElementById('demoAtlas').disabled"),true);
assert.equal(await js("document.getElementById('demoMidiPart').options.length"),4);
await js("document.getElementById('demoMidiAll').click();document.getElementById('demoMidiPart').value='Tenor';document.getElementById('demoMidiOne').click()");
await until(async()=>{const a=await readdir(dir);return a.includes('akashic-demo-34-all.mid')&&a.includes('akashic-demo-34-tenor.mid')},30000);
assert.equal((await readFile(join(dir,'akashic-demo-34-all.mid'))).readUInt16BE(10),5);assert.equal((await readFile(join(dir,'akashic-demo-34-tenor.mid'))).readUInt16BE(10),2);
const audio=await js("(async()=>{const b=await demoRender(FUGUE);let peak=0,energy=0,clipped=0;for(let c=0;c<2;c++)for(const x of b.getChannelData(c)){if(!Number.isFinite(x))throw Error('Invalid sample');peak=Math.max(peak,Math.abs(x));energy+=x*x;clipped+=Math.abs(x)>=1}return {duration:b.duration,peak,rms:Math.sqrt(energy/(2*b.length)),clipped}})()");
assert.ok(audio.duration>158&&audio.duration<159&&audio.peak<1&&audio.rms>.001&&audio.clipped===0);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({fugueBrowser:'passed',fourVoiceMidi:true,individualMidi:true,audio,externalRequests:0}));
}



{
const {writeFile}=await import('node:fs/promises');
const n=16000,w=Buffer.alloc(44+n*2);w.write('RIFF');w.writeUInt32LE(w.length-8,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(8000,24);w.writeUInt32LE(16000,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)w.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000)),44+i*2);const path=join(dir,'song-fixture.wav');await writeFile(path,w);
await js("window.atlas.studio.show('library','songUpload')");
const root=await cdp('DOM.getDocument'),field=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector:'#songUpload'});await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[path]});
await js("document.getElementById('songMethod').value='auto';document.getElementById('songAnalyze').click()");
await until(()=>js("window.atlas.song.importState().ready&&window.atlas.song.importState().notes===2"));
assert.equal(await js("window.atlas.studio.state().workspace"),'import');
await js("document.getElementById('songPreview').click()");await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));
assert.equal(await js("window.atlas.demos.selected()"),35);assert.equal(await js("window.atlas.studio.state().workspace"),'perform');await js("document.getElementById('studioStop').click()");
await js("window.atlas.studio.show('library','demoMidiAll');document.getElementById('demoMidiAll').click()");
await until(async()=> (await readdir(dir)).includes('akashic-demo-35-all.mid'));assert.ok((await readFile(join(dir,'akashic-demo-35-all.mid'))).readUInt16BE(10)>=3);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({uploadCoverBrowser:'passed',localAudio:true,notes:2,livePlayback:true,midi:true,externalRequests:0}));

await js("window.atlas.studio.show('import','songUpload')");
const bad=join(dir,'invalid-audio.wav');await writeFile(bad,'not an audio file');
await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[bad]});
await js("document.getElementById('songAnalyze').click()");await until(()=>js("!window.atlas.song.importState().busy&&window.atlas.song.importState().status.startsWith('Import failed:')"));
assert.equal(await js("window.atlas.song.importState().ready"),false);
assert.equal(await js("window.atlas.song.uploaded().notes"),2);
const stereo=Buffer.alloc(44+n*4);stereo.write('RIFF');stereo.writeUInt32LE(stereo.length-8,4);stereo.write('WAVEfmt ',8);stereo.writeUInt32LE(16,16);stereo.writeUInt16LE(1,20);stereo.writeUInt16LE(2,22);stereo.writeUInt32LE(8000,24);stereo.writeUInt32LE(32000,28);stereo.writeUInt16LE(4,32);stereo.writeUInt16LE(16,34);stereo.write('data',36);stereo.writeUInt32LE(n*4,40);for(let i=0;i<n;i++){const x=Math.round(32767*(.24*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000)+.07*Math.sin(2*Math.PI*110*i/8000)+.05*Math.sin(2*Math.PI*220*i/8000)));stereo.writeInt16LE(x,44+i*4);stereo.writeInt16LE(-x,46+i*4)}
const mixed=join(dir,'mixed-stereo.wav');await writeFile(mixed,stereo);await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[mixed]});
await js("document.getElementById('songMethod').value='mixed';document.getElementById('songStart').value='20';document.getElementById('songAnalyze').click()");
await until(()=>js("!window.atlas.song.importState().busy&&window.atlas.song.importState().status.includes('earlier start')"));
await js("document.getElementById('songStart').value='0';document.getElementById('songAnalyze').click();document.getElementById('songCancel').click()");
await until(()=>js("!window.atlas.song.importState().busy&&window.atlas.song.importState().status.startsWith('Cancelled')"));
await js("document.getElementById('songAnalyze').click()");await until(()=>js("window.atlas.song.importState().ready"));
const im=await js("window.atlas.song.importState()");assert.equal(im.method,'mixed');assert.equal(im.notes,2);assert.equal(im.channel,0);assert.ok(im.coverage>.8);
await js("document.getElementById('songPreview').click()");await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));await js("document.getElementById('studioStop').click()");
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({productionImport:'passed',mixedStereo:true,invalidFile:true,invalidRange:true,cancelRetry:true,estimatedNotes:im.notes,coverage:im.coverage,externalRequests:0}));

const screen=join(dir,'phone-screen-capture.mp4'),silentScreen=join(dir,'silent-screen-capture.mp4'),webm=join(dir,'phone-screen-capture.webm');
const ff=(args)=>{const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr||String(r.error||'FFmpeg fixture creation failed'))};
ff(['-f','lavfi','-i','color=c=black:s=160x96:r=12:d=2','-i',mixed,'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-shortest',screen]);
ff(['-f','lavfi','-i','color=c=black:s=160x96:r=12:d=2','-c:v','libx264','-pix_fmt','yuv420p','-an',silentScreen]);
ff(['-f','lavfi','-i','color=c=black:s=160x96:r=12:d=2','-i',path,'-c:v','libvpx-vp9','-c:a','libopus','-shortest',webm]);
await js("window.atlas.studio.show('import','songUpload')");
await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[silentScreen]});await js("document.getElementById('songAnalyze').click()");
await until(()=>js("!window.atlas.song.importState().busy&&window.atlas.song.importState().status.includes('no audio track')"));
await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[screen]});await js("document.getElementById('songMethod').value='mixed';document.getElementById('songAnalyze').click()");
await until(()=>js("!window.atlas.song.importState().busy"));
const mp4=await js("window.atlas.song.importState()");assert.ok(mp4.ready&&mp4.notes>=2&&mp4.coverage>.65,JSON.stringify(mp4));
await js("document.getElementById('songPreview').click()");await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));await js("document.getElementById('studioStop').click()");
await js("window.atlas.studio.show('import','songUpload')");await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[webm]});await js("document.getElementById('songMethod').value='isolated';document.getElementById('songAnalyze').click()");
await until(()=>js("!window.atlas.song.importState().busy"));const wm=await js("window.atlas.song.importState()");assert.ok(wm.ready&&wm.notes>=2&&wm.coverage>.65,JSON.stringify(wm));
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({phoneVideoImport:'passed',mp4AAC:mp4.notes,webmOpus:wm.notes,silentVideoRejected:true,localPlayback:true,externalRequests:0}));
await js("window.atlas.studio.show('import','songUpload')");await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[mixed]});await js("document.getElementById('songMethod').value='polyphonic';document.getElementById('songAnalyze').click()");
await until(()=>js("!window.atlas.song.importState().busy&&window.atlas.song.importState().ready"));
const pp=await js("window.atlas.song.importState()");assert.equal(pp.method,'polyphonic');assert.ok(pp.tracks.length>=2&&pp.notes>=3);
await js("document.getElementById('songSaveBundle').click()");await until(async()=> (await readdir(dir)).includes('akashic-transcription.json'));
const bundle=JSON.parse(await readFile(join(dir,'akashic-transcription.json'),'utf8'));assert.equal(bundle.version,'akashic-transcription-1');assert.equal(bundle.tracks.flatMap(t=>t.notes).length,pp.notes);
const root2=await cdp('DOM.getDocument'),bundleField=await cdp('DOM.querySelector',{nodeId:root2.root.nodeId,selector:'#songBundle'});await cdp('DOM.setFileInputFiles',{nodeId:bundleField.nodeId,files:[join(dir,'akashic-transcription.json')]});
await until(()=>js("window.atlas.song.importState().ready&&window.atlas.song.importState().status.startsWith('Imported')"));
await js("document.getElementById('songPreview').click()");await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));await js("document.getElementById('studioStop').click()");
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({polyphonicBrowser:'passed',detectedTracks:pp.tracks.length,detectedNotes:pp.notes,bundleRoundtrip:true,localPlayback:true}));

const livePath=join(dir,'live-transcription.wav'),sr=16000,duration=3,nFrames=sr*duration,wav=Buffer.alloc(44+nFrames*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(nFrames*2,40);for(let i=0;i<nFrames;i++){const x=.22*Math.sin(2*Math.PI*110*i/sr)+.18*Math.sin(2*Math.PI*261.626*i/sr)+.16*Math.sin(2*Math.PI*(i<sr*1.5?440:523.251)*i/sr)+.035*Math.sin(2*Math.PI*220*i/sr);wav.writeInt16LE(Math.round(32767*x),44+i*2)}await writeFile(livePath,wav);
await js("window.atlas.studio.show('transcribe','ltFile')");
const lr=await cdp('DOM.getDocument'),lf=await cdp('DOM.querySelector',{nodeId:lr.root.nodeId,selector:'#ltFile'});
await cdp('DOM.setFileInputFiles',{nodeId:lf.nodeId,files:[livePath]});
await js("document.getElementById('ltMonitor').checked=false;document.getElementById('ltStart').click()");
await until(()=>js("window.atlas.liveTranscription.state().phase==='recording'&&window.atlas.liveTranscription.state().snapshot.active.length===3"),10000);
const liveState=await js("window.atlas.liveTranscription.state()");assert.ok(liveState.snapshot.time<2.8&&liveState.snapshot.maxSimultaneous===3&&!liveState.microphoneActive);
await until(()=>js("window.atlas.liveTranscription.state().phase==='idle'&&!!window.atlas.liveTranscription.state().take"),15000);
const recorded=await js("window.atlas.liveTranscription.score()");assert.deepEqual([...new Set(recorded.tracks.flatMap(t=>t.notes.map(n=>n.midi)))].sort((a,b)=>a-b),[45,60,69,72]);assert.equal(recorded.tracks.flatMap(t=>t.notes).length,4);assert.ok(recorded.duration>=2.8&&recorded.duration<3.4);
await js("document.getElementById('ltMidi').click();document.getElementById('ltJson').click()");
await until(async()=>{const files=await readdir(dir);return files.includes('akashic-live-transcription.mid')&&files.includes('akashic-live-transcription.json')});
const lm=await readFile(join(dir,'akashic-live-transcription.mid'));assert.equal(lm.toString('ascii',0,4),'MThd');assert.equal(lm.readUInt16BE(10),4);assert.deepEqual(JSON.parse(await readFile(join(dir,'akashic-live-transcription.json'),'utf8')),recorded);
await js("document.getElementById('ltPerform').click()");await until(()=>js("window.atlas.demos.state().playing&&window.atlas.demos.state().scheduled>0"));await js("document.getElementById('studioStop').click()");
await js("window.atlas.studio.show('transcribe','ltStart');document.getElementById('ltStart').click()");
await until(()=>js("window.atlas.liveTranscription.state().phase==='recording'&&window.atlas.liveTranscription.state().snapshot.active.length>0"));
await js("window.atlas.studio.show('library')");assert.equal(await js("window.atlas.liveTranscription.state().phase"),'idle');assert.equal(await js("window.atlas.liveTranscription.state().microphoneActive"),false);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({liveTranscriptionBrowser:'passed',realTimeAudioCallback:true,simultaneous:3,recordedNotes:4,midiTracks:4,scoreExport:true,performanceHandoff:true,stopOnNavigate:true,externalRequests:0}));




}


{
const first=await js("window.atlas.conductor.sessions()");assert.equal(first.length,1);assert.equal(first[0].notes,score.notes.length);assert.deepEqual(await js("window.atlas.conductor.score()"),score);
await js("window.atlas.studio.show('conduct','conName');document.getElementById('conName').value='First take';document.getElementById('conRename').click()");
assert.equal(await js("window.atlas.conductor.sessions()[0].name"),'First take');
await js("document.getElementById('conJournalPrev').click()");
assert.equal(await js("document.getElementById('conLog').children.length"),1);
await js("document.getElementById('conReplay').click()");await until(()=>js("conMode==='replay'"),30000);await js("document.getElementById('conStop').click()");
assert.equal(await js("window.atlas.conductor.sessions().length"),1);
const root=await cdp('DOM.getDocument'),field=await cdp('DOM.querySelector',{nodeId:root.root.nodeId,selector:'#conImport'});await cdp('DOM.setFileInputFiles',{nodeId:field.nodeId,files:[join(dir,'akashic-session.json')]});
await until(()=>js("document.getElementById('conStatus').textContent.startsWith('Imported')"));assert.equal(await js("window.atlas.conductor.sessions().length"),1);
await js("document.getElementById('conName').value='Second take';document.getElementById('conStart').click()");await until(()=>js("conMode==='live'&&conScore.notes.length>=2"));
assert.equal(await js("window.atlas.conductor.sessions().length"),1);await js("document.getElementById('conStop').click()");assert.equal(await js("window.atlas.conductor.sessions().length"),2);assert.equal(await js("window.atlas.conductor.sessions()[0].name"),'Second take');
await js("document.getElementById('conStop').click()");assert.equal(await js("window.atlas.conductor.sessions().length"),2);
await js("document.getElementById('conSessions').value="+JSON.stringify(first[0].id)+";document.getElementById('conSessions').dispatchEvent(new Event('change'))");
assert.deepEqual(await js("window.atlas.conductor.score()"),score);assert.equal(await js("JSON.parse(localStorage.getItem(SESSION_STORE)).items.length"),2);
await cdp('Page.reload');await until(()=>js("!!window.atlas?.song"));assert.equal(await js("window.atlas.conductor.sessions().length"),2);
assert.equal(await js("document.getElementById('conSessions').options.length"),3);
assert.ok((await js("window.atlas.conductor.sessions()")).some(x=>x.name==='First take'&&x.notes===score.notes.length));
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)));
console.log(JSON.stringify({namedSessions:'passed',recordings:2,duplicateImport:false,replayDuplicate:false,stopDuplicate:false,persistent:true,originalScorePreserved:true}));
}

{
const {createServer}=await import('node:http'),{writeFile}=await import('node:fs/promises');
const routes={'/reference-lab.html':['text/html',await readFile('reference-lab.html')],'/reference-lab.mjs':['text/javascript',await readFile('reference-lab.mjs')],'/src/studio-deck.js':['text/javascript',await readFile('src/studio-deck.js')]};
const server=createServer((req,res)=>{const item=routes[req.url];if(!item){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':item[0]});res.end(item[1])});
const sockets=new Set();server.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket))});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));try{
const origin='http://127.0.0.1:'+server.address().port;
await cdp('Page.navigate',{url:origin+'/reference-lab.html'});
await until(()=>js("typeof document.getElementById('set')?.onclick==='function'"));
await js("document.getElementById('link').value='https://youtu.be/dQw4w9WgXcQ?is=pK1gTw_6XTNIN1zt';document.getElementById('set').click()");
assert.equal(await js("document.getElementById('reference').href"),'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
const n=16000,w=Buffer.alloc(44+n*2);w.write('RIFF');w.writeUInt32LE(w.length-8,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(8000,24);w.writeUInt32LE(16000,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(n*2,40);
for(let i=0;i<n;i++)w.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000)),44+2*i);
const local=join(dir,'reference-fixture.wav');await writeFile(local,w);
const doc=await cdp('DOM.getDocument'),node=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#audio'});await cdp('DOM.setFileInputFiles',{nodeId:node.nodeId,files:[local]});
await js("document.getElementById('rights').checked=true;document.getElementById('duration').value='2';document.getElementById('analyze').click()");
await until(()=>js("!document.getElementById('all').disabled"),30000);
await js("document.getElementById('all').click();document.getElementById('json').click()");
await until(async()=>{const a=await readdir(dir);return a.includes('reference-all.mid')&&a.includes('reference-score.json')});
const report=JSON.parse(await readFile(join(dir,'reference-score.json'),'utf8'));assert.equal(report.reference.id,'dQw4w9WgXcQ');assert.deepEqual(report.parts[0].notes.map(n=>n.midi),[69,72]);assert.equal((await readFile(join(dir,'reference-all.mid'))).readUInt16BE(10),2);
assert.deepEqual(exceptions,[]);assert.ok(requests.every(u=>!/^https?:/i.test(u)||u.startsWith(origin+'/')));
console.log(JSON.stringify({referenceBrowser:'passed',canonicalReference:true,localAudio:true,midi:true,noExternalRequests:true}));
}finally{
// Chromium may leave speculative or keep-alive sockets open after all assertions.
// Stop accepting connections before destroying existing test-only sockets.
await new Promise((ok,no)=>{server.close(err=>err?no(err):ok());server.closeAllConnections();for(const socket of sockets)socket.destroy()});
console.log(JSON.stringify({referenceServerCleanup:'passed'}));
}
}

}finally{ws?.close();child.kill();await sleep(200);await rm(dir,{recursive:true,force:true,maxRetries:5}).catch(()=>{})}
