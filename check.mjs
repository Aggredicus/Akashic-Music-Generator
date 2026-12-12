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


/* Word Conductor regressions: preserve the original Atlas suite above. */
const q=vm.runInNewContext(script.slice(0,end)+'\n({conNew,conResolve,conCue,conNote,conValidate,conPlan,conSchedule,conState,conReview,conExample,conTrain,conModel,conModelOK,conDistance,conEmbed,conForward,conSuggest,conPCM,conLength,conConfig,fixedSeed,openingConfig})',{crypto:webcrypto});
const cfg={...q.openingConfig,bpm:90,volume:.7,auto:true};
const session=q.conNew(q.fixedSeed(Array.from({length:16},(_,i)=>i%12),171),cfg);
const cache=new Map();
for(let i=0;i<8;i++)q.conNote(session,i/3,cache);
const echo=q.conReview(session,7,cfg.text,null,2.34);
assert.equal(q.conExample(session,session.reviews[echo]),null);
const rev=q.conReview(session,7,'peaceful calm folk',4,2.35);
const example=q.conExample(session,session.reviews[rev]);
assert.equal(example.x.length,25);assert.equal(example.y.length,9);
const a=q.conTrain(q.conModel(),example.x,example.y),b=q.conTrain(q.conModel(),example.x,example.y);
assert.ok(a.after<a.before&&Number.isFinite(a.adv));assert.equal(JSON.stringify(a),JSON.stringify(b));assert.ok(q.conModelOK(a.model));
const cue=q.conResolve(cfg,'celestial jazz; key=F#; bpm=120; harmony=35');
assert.equal(cue.key,6);assert.equal(cue.bpm,120);assert.equal(cue.h,.35);assert.equal(cue.auto,false);
q.conCue(session,cue,2.4);const winning=q.conResolve(cue,'gentle folk; key=Bb; bpm=96');
q.conCue(session,winning,2.5);assert.equal(winning.key,10);
for(let i=0;i<8;i++)q.conNote(session,8/3+i*30/96,cache);
assert.equal(session.notes[8].cue,2);assert.equal(session.cues[1].step,session.cues[2].step);
const data=JSON.stringify(session),restored=q.conValidate(JSON.parse(data));
assert.equal(JSON.stringify(restored),data);
assert.equal(q.conPlan(restored,8).a[8],session.notes[8].p);
assert.ok(q.conLength(restored)<180);
const bad=fn=>{const c=JSON.parse(data);fn(c);assert.throws(()=>q.conValidate(c))};
bad(x=>x.version='future');bad(x=>x.notes[8].cue=1);bad(x=>x.notes[8].p=12);bad(x=>x.notes[8].t=0);bad(x=>x.cues[0].v.bright=3);bad(x=>x.cues[0].v.chords=[]);bad(x=>x.cues[0].c.text='x'.repeat(513));bad(x=>x.seed.u[0]=1);bad(x=>x.reviews[0].rating=9);bad(x=>x.notes=Array(1025).fill(x.notes[0]));
assert.equal(q.conDistance(q.conEmbed('peaceful').p,q.conEmbed('calm').p),0);
assert.ok(q.conDistance(q.conEmbed('peaceful').p,q.conEmbed('electronic').p)>.5);
assert.equal(q.conEmbed('not jazz').p,null);assert.equal(q.conEmbed('zzzzzz').p,null);
assert.equal(q.conSuggest(q.conModel(),session),null);
function schedule(s){const calls=[],audio={master:{gain:{setValueAtTime(...a){calls.push(['gain',...a])},setTargetAtTime(...a){calls.push(['target',...a])}}},voice(...a){calls.push(['voice',...a]);return {}},drum(...a){calls.push(['drum',...a])}},state=q.conState();for(let i=0;i<s.notes.length;i++)q.conSchedule(audio,s,i,state);return JSON.stringify(calls)}
assert.equal(schedule(session),schedule(restored));
const wav=q.conPCM({numberOfChannels:2,length:3,sampleRate:44100,getChannelData:i=>new Float32Array(i?[.5,-.5,0]:[0,.25,-.25])});
assert.equal(wav.buf.byteLength,56);assert.equal(new DataView(wav.buf).getUint32(24,true),44100);assert.equal(wav.clipped,0);assert.equal(wav.peak,.5);
assert.ok(html.includes('id="conMessage" maxlength="512"')&&html.includes('id="conListen" maxlength="512"'));
console.log(JSON.stringify({conductor:'passed',notes:restored.notes.length,cues:restored.cues.length,listenerTraining:[a.before,a.after],deterministicSchedule:true}));


/* Council fixtures are synthetic acceptance-policy tests, not listening evidence. */
const cc=vm.runInNewContext(script.slice(0,end)+'\n({ccNew,ccAdd,ccBulkAdd,ccValidate,ccResults,ccTraining,ccMetrics,ccAudioOK,ccDescribe,CC_KEYS,conModel,conModelOK,conNew,conCue,fixedSeed,openingConfig})',{crypto:webcrypto});
const cfg2={...cc.openingConfig,bpm:90,volume:.7,auto:true};
const seed2=cc.fixedSeed(Array.from({length:16},(_,i)=>i%12),171);
const trial=cc.ccNew(seed2,cfg2,{...cfg2,a:'Jazz',b:'Jazz',h:.6,key:11,bpm:160,volume:1},1,'0123456789abcdef');
assert.equal(trial.baseline,1);assert.equal(trial.clips[0].cues[0].c.key,cfg2.key);assert.equal(trial.clips[0].cues[0].c.bpm,cfg2.bpm);assert.equal(trial.clips[0].cues[0].c.volume,cfg2.volume);
assert.equal(trial.clips[0].notes.length,16);assert.equal(trial.clips[1].notes.length,16);
const timestamp=cc.conNew(seed2,cfg2);cc.conCue(timestamp,cfg2,.12345678);cc.conCue(timestamp,cfg2,.12345678);assert.equal(timestamp.cues[1].at,timestamp.cues[2].at);
const signal=[{clipped:0,peak:.5,rms:.1,dc:0},{clipped:0,peak:.4,rms:.1,dc:0}];
assert.equal(cc.ccResults(trial,signal).eligible,false);
const review=(role,clip,rating=clip===0?4:3,confidence=4)=>({clip,role,reviewer:'fixture',source:'human',text:clip===0?'luminous wisdom folk':'calm meditation',rating,confidence});
const pkt={trial:trial.id,reviews:cc.CC_KEYS.flatMap(role=>[review(role,0),review(role,1)])};
assert.equal(cc.ccBulkAdd(trial,pkt),12);const good=cc.ccResults(trial,signal);assert.equal(good.eligible,true);assert.equal(good.coverage,6);assert.equal(good.mean,1);assert.ok(good.semantic.candidate<good.semantic.baseline);
assert.throws(()=>cc.ccAdd(trial,review('emotion',0)));
assert.throws(()=>cc.ccBulkAdd(trial,{trial:'wrong',reviews:[review('emotion',0)]}));
const prior=trial.reviews.length;assert.throws(()=>cc.ccBulkAdd(trial,{trial:trial.id,reviews:[{...review('emotion',0),reviewer:'new'},{...review('harmony',0),rating:7}]}));assert.equal(trial.reviews.length,prior);
const copy=()=>cc.ccValidate(JSON.parse(JSON.stringify(trial)));
let t=copy();t.reviews.find(r=>r.role==='culture'&&r.clip===0).rating=null;assert.equal(cc.ccResults(t,signal).eligible,false);
t=copy();t.reviews.find(r=>r.role==='culture'&&r.clip===0).confidence=2;assert.equal(cc.ccResults(t,signal).coverage,5);
t=copy();t.reviews.find(r=>r.role==='culture'&&r.clip===0).rating=1;assert.equal(cc.ccResults(t,signal).regression,true);assert.equal(cc.ccResults(t,signal).eligible,false);
t=copy();t.reviews.find(r=>r.role==='emotion'&&r.clip===0).text='unknownword';assert.equal(cc.ccResults(t,signal).semantic,null);assert.equal(cc.ccResults(t,signal).eligible,false);
assert.equal(cc.ccResults(trial,[{...signal[0],clipped:1},signal[1]]).eligible,false);
assert.equal(cc.ccResults(trial,null).eligible,false);
assert.throws(()=>cc.ccTraining(trial,cc.conModel()));trial.revealed=true;
const learn=cc.ccTraining(trial,cc.conModel());assert.equal(learn.used,2);assert.equal(learn.model.n,2);assert.ok(cc.conModelOK(learn.model));trial.trained=true;assert.throws(()=>cc.ccTraining(trial,learn.model));assert.throws(()=>cc.ccAdd(trial,{...review('emotion',0),reviewer:'late'}));
assert.equal(JSON.stringify(copy()),JSON.stringify(trial));
for(const mut of [x=>x.clips[0].cues[0].c.key=11,x=>x.clips[0].seed.base[0]=11,x=>x.reviews.push(x.reviews[0]),x=>x.reviews[0].source='unverified',x=>x.trained=true&&!(x.revealed=false),x=>x.clips[0].notes[0].p=12]){const bad=JSON.parse(JSON.stringify(trial));mut(bad);assert.throws(()=>cc.ccValidate(bad))}
const sample=new Float32Array([.2,-.2,.2,-.2]);const buf={numberOfChannels:2,length:sample.length,sampleRate:44100,getChannelData:()=>sample};
const stats=cc.ccMetrics(buf);assert.ok(cc.ccAudioOK(stats));assert.ok(Math.abs(stats.rms-.2)<1e-6);assert.equal(stats.correlation,1);assert.equal(stats.clipped,0);assert.equal(stats.dc,0);
assert.equal(cc.ccAudioOK(cc.ccMetrics({...buf,getChannelData:()=>new Float32Array(4)})),false);
assert.equal(cc.ccAudioOK(cc.ccMetrics({...buf,getChannelData:()=>new Float32Array([1,-1,0,0])})),false);
assert.throws(()=>cc.ccMetrics({...buf,getChannelData:()=>new Float32Array([NaN,0,0,0])}));
console.log(JSON.stringify({council:'passed',syntheticRoles:good.coverage,syntheticMean:good.mean,syntheticSemantic:good.semantic,trainedClipDistributions:learn.used,validatedSignal:true,sameTickCue:true}));


/* Deterministic evolution and adversarial report integrity regressions. */
const ev=vm.runInNewContext(script.slice(0,end)+'\n({evRoot,evMutate,evAnalyze,evValidate,evRecord,evRanks,evGenome,evReportMatch,ccNew,ccTraining,ccAdd,ccValidate,ccResults,conModel,conModelOK,fixedSeed,openingConfig,CC_KEYS})',{crypto:webcrypto});
const ec={...ev.openingConfig,bpm:90,volume:.7,auto:true},es=ev.fixedSeed(Array.from({length:16},(_,i)=>i%12),171);
const garden=ev.evRoot(es,ec,271828),clone=ev.evRoot(es,ec,271828);
for(const g of [garden,clone]){assert.equal(ev.evMutate(g,0).length,8);assert.equal(ev.evMutate(g,1).length,8)}
assert.equal(JSON.stringify(garden),JSON.stringify(clone));assert.equal(garden.nodes.length,17);assert.equal(garden.nodes[9].parent,1);assert.equal(garden.nodes[9].generation,2);assert.equal(new Set(garden.nodes.map(n=>ev.evGenome(n.c))).size,17);
assert.deepEqual(Array.from(ev.evRanks([[1,0],[0,1],[0,0],[.5,.5],[1,1]])),[1,1,2,1,0]);
const er=ev.evAnalyze(garden,ev.conModel());assert.ok(er.every(x=>x.objectives.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&x.predicted===null));assert.ok(er.some(x=>x.rank===0));assert.equal(JSON.stringify(er),JSON.stringify(ev.evAnalyze(clone,ev.conModel())));
const et=ev.ccNew(es,garden.nodes[0].c,garden.nodes[1].c,0,'abcdef0123456789');for(const clip of [0,1])ev.ccAdd(et,{clip,role:'emotion',reviewer:'fixture',source:'human',text:clip?'luminous hope':'calm peace',rating:4,confidence:4});et.revealed=true;
assert.equal(ev.evReportMatch(garden,1,et),true);assert.throws(()=>ev.evRecord(garden,2,et));assert.equal(ev.evRecord(garden,1,et),1);assert.throws(()=>ev.evRecord(garden,1,et));
assert.equal(JSON.stringify(ev.evValidate(JSON.parse(JSON.stringify(garden)))),JSON.stringify(garden));
const trained=ev.ccTraining(et,ev.conModel());assert.ok(ev.conModelOK(trained.model));assert.equal(trained.model.seen.length,1);
const altered=JSON.parse(JSON.stringify(et));altered.id='0123456789abcdef';altered.baseline=1;altered.clips.reverse();for(const r of altered.reviews)r.clip=1-r.clip;assert.throws(()=>ev.ccTraining(altered,trained.model),/already trained/);
for(const mutate of [t=>t.clips[0].notes[0].p=(t.clips[0].notes[0].p+1)%12,t=>t.clips[0].cues[0].v.bright=.123,t=>t.clips[0].cues[0].c.h=.123]){const t=JSON.parse(JSON.stringify(et));mutate(t);assert.throws(()=>ev.ccValidate(t))}
for(const mutate of [g=>g.nodes[9].parent=9,g=>g.nodes[9].generation=1,g=>g.nodes[9].c.bpm=140,g=>g.nodes[9].c.text='different',g=>g.evidence[0].node=2,g=>g.rng=-1]){const g=JSON.parse(JSON.stringify(garden));mutate(g);assert.throws(()=>ev.evValidate(g))}
const em=ev.conModel();em.n=3;assert.ok(ev.evAnalyze(garden,em).every(x=>x.objectives.length===4&&x.predicted!==null));
const echoTrial=ev.ccNew(es,ec,{...ec,a:'Jazz',b:'Jazz',h:.6},0,'1111111111111111');
for(const role of ev.CC_KEYS)for(const clip of [0,1])ev.ccAdd(echoTrial,{clip,role,reviewer:'echo',source:'human',text:ec.text,rating:clip?5:3,confidence:5});
assert.equal(ev.ccResults(echoTrial,[{clipped:0,peak:.5,rms:.1,dc:0},{clipped:0,peak:.5,rms:.1,dc:0}]).eligible,false);
const cap=ev.evRoot(es,ec,4);while(cap.nodes.length<65)ev.evMutate(cap,0);assert.equal(cap.nodes.length,65);assert.throws(()=>ev.evMutate(cap,0));
console.log(JSON.stringify({evolution:'passed',nodes:garden.nodes.length,paretoFront:er.filter(x=>x.rank===0).length,deterministic:true,archiveRoundtrip:true,duplicateTrainingBlocked:true,forgedScoreRejected:true,echoGateRejected:true,maxNodes:cap.nodes.length}));


{
/* Learning lab fixtures: simulated labels test partitioning and learning mechanics, not artistic quality. */
const rl=vm.runInNewContext(script.slice(0,end)+'\n({rlNew,rlAdd,rlValidate,rlGroup,rlSplit,rlSamples,rlFit,rlAgreement,rlEmbed,rlRank,rlSpectrum,ccNew,ccAdd,fixedSeed,openingConfig,evRoot,evMutate,CC_KEYS})',{crypto:webcrypto});
const research=rl.rlNew(),rc={...rl.openingConfig,bpm:90,volume:.7,auto:false};
for(let i=0;i<12;i++){const seed=rl.fixedSeed(Array.from({length:16},(_,j)=>(i+j)%12),i+1),t=rl.ccNew(seed,{...rc,text:'luminous wisdom nebular'},{...rc,a:'Jazz',b:'Jazz',h:.6},i%2,i.toString(16).padStart(16,'0'));for(const clip of [0,1])for(const role of rl.CC_KEYS)for(const reviewer of ['fixture-1','fixture-2'])rl.ccAdd(t,{clip,role,reviewer,source:'human',text:clip===t.baseline?'calm peace':'luminous hope',rating:clip===t.baseline?3:4,confidence:4});t.revealed=true;rl.rlAdd(research,t)}
assert.equal(research.reports.length,12);
assert.equal(JSON.stringify(rl.rlValidate(JSON.parse(JSON.stringify(research)))),JSON.stringify(research));
assert.throws(()=>rl.rlAdd(research,{...research.reports[0],id:'ffffffffffffffff'}));
assert.throws(()=>rl.rlAdd(research,{...research.reports[0],id:'eeeeeeeeeeeeeeee',revealed:false}));
const fit=rl.rlFit(research),trainGroups=new Set(research.reports.filter(t=>rl.rlSplit(t)==='train').map(rl.rlGroup)),testGroups=new Set(research.reports.filter(t=>rl.rlSplit(t)==='holdout').map(rl.rlGroup));
assert.ok(trainGroups.size>0&&testGroups.size>0);assert.ok([...testGroups].every(g=>!trainGroups.has(g)));assert.equal(fit.summary.trainLabels,fit.summary.trainClips);assert.ok(fit.summary.holdoutLabels>0);
assert.ok(Number.isFinite(fit.summary.semanticLoss)&&Number.isFinite(fit.summary.ratingMAE));assert.ok(Math.abs(fit.summary.uniformLoss-Math.log(9))<1e-12);assert.ok(fit.lex.some(x=>x.word==='nebular'&&x.groups>=2));assert.ok(rl.rlEmbed('nebular',fit.lex));assert.equal(rl.rlEmbed('unseenword',fit.lex),null);
const modified=JSON.parse(JSON.stringify(research));for(const t of modified.reports.filter(t=>rl.rlSplit(t)==='holdout'))for(const r of t.reviews){r.text='experimental alien';r.rating=1}
const f2=rl.rlFit(modified);assert.equal(JSON.stringify(fit.model),JSON.stringify(f2.model));assert.equal(JSON.stringify(fit.lex),JSON.stringify(f2.lex));assert.equal(JSON.stringify(rl.rlAgreement(research)),JSON.stringify(rl.rlAgreement(modified)));
assert.ok(rl.rlAgreement(research).every(x=>x.mae===0&&x.n>0&&x.agreement<1));assert.equal(rl.rlFit(rl.rlNew()).summary.semanticLoss,null);
const g2=rl.evRoot(research.reports[0].clips[0].seed,rc,271828);rl.evMutate(g2,0);const rr=rl.rlRank(g2,fit);assert.equal(rr.length,9);assert.ok(rr.every(x=>x.ratings.length===6&&x.ratings.every(v=>v>=1&&v<=5)&&x.rank>=0));
const sine=new Float32Array(8192);for(let i=0;i<sine.length;i++)sine[i]=.2*Math.sin(2*Math.PI*1000*i/44100);
const buf={length:sine.length,sampleRate:44100,numberOfChannels:2,getChannelData:()=>sine};const spectrum=rl.rlSpectrum(buf);assert.ok(Math.abs(spectrum.centroid-1000)<50);assert.ok(spectrum.bands[2]>.98);assert.ok(Math.abs(spectrum.bands.reduce((a,b)=>a+b,0)-1)<1e-9);assert.equal(rl.rlSpectrum({...buf,getChannelData:()=>new Float32Array(sine.length)}).centroid,null);
assert.throws(()=>rl.rlSpectrum({...buf,getChannelData:()=>new Float32Array(sine.length).fill(NaN)}));
console.log(JSON.stringify({research:'passed',synthetic:fit.summary,holdoutIsolation:true,lexiconIsolation:true,criticIsolation:true,learnedCandidates:rr.length,fftToneHz:spectrum.centroid}));


/* Adapter tests use a deliberately synthetic process, not a real AI reviewer. */
const {manifest,validateResponse,runAdapter}=await import('./review-adapter.mjs');
const {mkdtemp,writeFile,rm}=await import('node:fs/promises');const {tmpdir}=await import('node:os');const {join}=await import('node:path');
const ad=await mkdtemp(join(tmpdir(),'akashic-adapter-'));try{
const trialId='1234567890abcdef',names=['A','B'].map(x=>'council-'+trialId+'-'+x+'.wav'),packet={version:'akashic-council-1',trial:trialId,files:names,roles:Object.fromEntries(rl.CC_KEYS.map(k=>[k,k]))};
const wave=Buffer.alloc(48);wave.write('RIFF',0);wave.writeUInt32LE(40,4);wave.write('WAVEfmt ',8);wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(2,22);wave.writeUInt32LE(44100,24);wave.writeUInt32LE(176400,28);wave.writeUInt16LE(4,32);wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(4,40);
for(const n of names)await writeFile(join(ad,n),wave);
const pp=join(ad,'blind.json');await writeFile(pp,JSON.stringify(packet));const input=await manifest(pp);assert.equal(input.clips.length,2);assert.ok(!('baseline' in input)&&!('prompt' in input));
const reply={trial:trialId,reviews:[{clip:'A',role:'emotion',reviewer:'fixture-only',source:'audio-ai',text:'Synthetic adapter fixture; not audio evidence.',rating:null,confidence:1}]};
assert.deepEqual(validateResponse(reply,trialId),reply);
assert.throws(()=>validateResponse({...reply,trial:'other'},trialId));assert.throws(()=>validateResponse({...reply,reviews:[...reply.reviews,...reply.reviews]},trialId));
const output=await runAdapter(input,process.execPath,['-e','process.stdin.resume();process.stdin.on("end",()=>console.log('+JSON.stringify(JSON.stringify(reply))+'))'],3000);assert.deepEqual(output,reply);
await assert.rejects(runAdapter(input,process.execPath,['-e','process.stdout.write("x".repeat(40000))'],3000),/exceeds/);
await assert.rejects(runAdapter(input,process.execPath,['-e','setTimeout(()=>{},5000)'],100),/timed out/);
await writeFile(pp,JSON.stringify({...packet,files:['../secret.wav',names[1]]}));await assert.rejects(manifest(pp),/filenames/);
console.log(JSON.stringify({adapter:'passed',pathTraversalRejected:true,duplicateRejected:true,outputBounded:true,timeoutEnforced:true,syntheticProcess:true}));
}finally{await rm(ad,{recursive:true,force:true})}

}


{
const dm=vm.runInNewContext(script.slice(0,end)+'\n({DEMOS,demoPlan,demoSeeds,demoSchedule,DEMO_TIMBRES,encode})',{crypto:webcrypto});
assert.equal(dm.DEMOS.length,30);assert.equal(new Set(dm.DEMOS.map(d=>d.tradition)).size,30);assert.equal(new Set(dm.DEMOS.map(d=>d.title)).size,30);
const plans=dm.DEMOS.map(d=>dm.demoPlan(d));assert.equal(new Set(plans.map(p=>p.events.map(e=>e.m).join(','))).size,30);
assert.equal(new Set(dm.DEMOS.map(d=>d.tone)).size,8);
assert.ok(new Set(dm.DEMOS.map(d=>d.rhythm)).size>=20);assert.ok(dm.DEMOS.some(d=>d.scale.some(p=>p%1!==0)));
for(const [i,d] of dm.DEMOS.entries()){const p=plans[i];assert.equal(p.events.length,64);assert.equal(p.events[63].m,d.tonic);assert.ok(p.length>=10&&p.length<120);assert.ok(p.events.every(e=>Number.isFinite(e.m)&&e.m>=48&&e.m<=96&&e.d>0));assert.ok(p.events.slice(1).every((e,j)=>e.t>=p.events[j].t+p.events[j].d-1e-9));assert.equal(JSON.stringify(p),JSON.stringify(dm.demoPlan(d)));
const seeds=dm.demoSeeds(d);assert.equal(seeds.length,4);for(const s of seeds){assert.equal(s.base.length,16);assert.ok(s.base.every(p=>Number.isInteger(p)&&p>=0&&p<12));assert.ok(dm.encode(s.base)>=0n)}let voices=0,drums=0;dm.demoSchedule({master:{gain:{}},voice(...a){assert.ok(a.slice(0,4).every(Number.isFinite));assert.ok(a[1]>=0&&a[2]>0&&a[3]>0);voices++},drum(t,n,a){assert.ok(Number.isFinite(t)&&Number.isFinite(a));drums++}},d,p);assert.ok(voices>=64)}
console.log(JSON.stringify({demos:'passed',tracks:30,distinctMelodies:30,notes:1920,timbres:8,minSeconds:Math.min(...plans.map(x=>x.length)),maxSeconds:Math.max(...plans.map(x=>x.length))}));
}


{
const cv=vm.runInNewContext(script.slice(0,end)+'\n({COVERS,ODE_BARS,coverPlan,coverSchedule,demoSeeds})',{crypto:webcrypto});
assert.equal(cv.COVERS.length,4);assert.equal(cv.ODE_BARS.length,16);assert.ok(cv.ODE_BARS.every(bar=>bar.reduce((s,x)=>s+x[1],0)===8));
const melody=cv.coverPlan(cv.COVERS[0]).events;assert.equal(melody.length,62);assert.deepEqual(Array.from(melody.slice(0,15),e=>e.m),[66,66,67,69,69,67,66,64,62,62,64,66,66,64,64]);assert.equal(Math.min(...melody.map(e=>e.m)),57);
for(const d of cv.COVERS.filter(d=>!d.fugue)){const p=cv.coverPlan(d);assert.deepEqual(Array.from(p.events,e=>e.m),Array.from(melody,e=>e.m));assert.equal(p.events.at(-1).m,62);assert.ok(Math.abs(p.length-(64*60/d.bpm+2.28))<1e-8);let calls=0;cv.coverSchedule({master:{gain:{}},voice(...a){assert.ok(a.slice(0,4).every(Number.isFinite));calls++}},d,p);assert.ok(calls>62);assert.equal(cv.demoSeeds(d).length,4)}
console.log(JSON.stringify({covers:'passed',bars:16,notes:62,arrangements:3}));
}


{
const mi=vm.runInNewContext(script.slice(0,end)+'\n({DEMOS,COVERS,midiDemo,midiConductor,midiEncode,midiVLQ,resonantCurve,resonantPartials,resonantDecay,RESONANT_TIMBRES,coverPlan,conNew,conNote,fixedSeed,openingConfig})',{crypto:webcrypto});
function parse(buf){const b=Buffer.from(buf);assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt32BE(4),6);assert.equal(b.readUInt16BE(8),1);assert.equal(b.readUInt16BE(12),960);const tracks=[];let p=14;while(p<b.length){assert.equal(b.toString('ascii',p,p+4),'MTrk');const end=p+8+b.readUInt32BE(p+4);p+=8;let time=0,name='',notes=0,bends=[],on=new Map(),pitches=[];const vlq=()=>{let n=0,v;do{v=b[p++];n=(n<<7)|(v&127)}while(v&128);return n};while(p<end){time+=vlq();const s=b[p++];if(s===255){const k=b[p++],l=vlq();if(k===3)name=b.toString('ascii',p,p+l);p+=l;continue}const k=s&240,ch=s&15,n=b[p++];if(k===192)continue;const v=b[p++];assert.ok(n<128&&v<128);if(k===224)bends.push(n+(v<<7));if(k===144&&v){assert.ok(!on.has(ch+':'+n));on.set(ch+':'+n,time);notes++;pitches.push(n)}if(k===128||k===144&&!v){assert.ok(on.has(ch+':'+n));assert.ok(time>on.get(ch+':'+n));on.delete(ch+':'+n)}}assert.equal(p,end);assert.equal(on.size,0);tracks.push({name,notes,bends,pitches})}assert.equal(tracks.length,b.readUInt16BE(10));return tracks}
for(const d of [...mi.DEMOS,...mi.COVERS]){const parts=mi.midiDemo(d),all=parse(mi.midiEncode(parts,d.bpm));assert.equal(all.length,parts.length+1);assert.ok(all.slice(1).every(t=>t.notes>0));for(const part of parts){const tr=parse(mi.midiEncode([part],d.bpm));assert.equal(tr.length,2);assert.equal(tr[1].name,part.name)}if(d.cover&&!d.fugue){const lead=all.find(t=>t.name==='Lead');assert.deepEqual(lead.pitches,Array.from(mi.coverPlan(d).events,e=>e.m));assert.equal(lead.notes,62)}}
const bronze=mi.midiDemo(mi.COVERS[2]);assert.deepEqual(Array.from(bronze,p=>p.name),['Lead','Accompaniment','Bass']);const micro=parse(mi.midiEncode(mi.midiDemo(mi.DEMOS[6]),mi.DEMOS[6].bpm));assert.ok(micro.some(t=>t.bends.some(x=>x!==8192)));
const cfg={...mi.openingConfig,bpm:90,volume:.7,auto:true},s=mi.conNew(mi.fixedSeed(Array.from({length:16},(_,i)=>i%12),171),cfg);for(let i=0;i<16;i++)mi.conNote(s,i/3);const session=mi.midiConductor(s);assert.ok(session.some(p=>p.name==='Harmony pad'));assert.ok(session.some(p=>p.name==='Bass'));assert.equal(parse(mi.midiEncode(session,120)).length,session.length+1);
const cv=mi.resonantCurve();assert.ok(cv.every(Number.isFinite));assert.equal(cv[0],-1);assert.equal(cv.at(-1),1);assert.equal(cv[(cv.length-1)/2],0);assert.ok(cv.every((v,i)=>i===0||v>=cv[i-1]));
assert.ok(mi.RESONANT_TIMBRES.metal.p.every(([r])=>r===.5||Number.isInteger(r)));assert.ok(mi.resonantDecay(6,1,1)<mi.resonantDecay(1,1,1));assert.ok(mi.resonantPartials([[1,1],[100,1]],69,44100).length===1);
console.log(JSON.stringify({midi:'passed',catalog:34,perInstrument:true,allTracks:true,microtonalPitchBends:true,conductor:true,tunedBellModes:true,antiAliasingGuard:true}));
}


{
const fg=vm.runInNewContext(script.slice(0,end)+'\n({FUGUE,FUGUE_VOICES,fuguePlan,fugueSchedule,demoSeeds,midiDemo,midiEncode})',{crypto:webcrypto});
const voices=fg.FUGUE_VOICES,plan=fg.fuguePlan(fg.FUGUE);
assert.deepEqual(Array.from(voices,v=>v.name),['Soprano','Alto','Tenor','Bass']);
assert.deepEqual(Array.from(voices,v=>v.notes.length),[244,253,214,187]);
assert.deepEqual(Array.from(voices,v=>v.notes[0][0]),[64,0,192,128]);
assert.deepEqual(Array.from(voices,v=>v.notes[0][2]),[69,62,57,50]);
assert.deepEqual(Array.from(voices,v=>v.notes.at(-1)[2]),[74,66,57,50]);
for(const v of voices){assert.equal(v.notes.at(-1)[0]+v.notes.at(-1)[1],1248);for(let i=0;i<v.notes.length;i++){const [t,d,m]=v.notes[i];assert.ok(Number.isInteger(t)&&Number.isInteger(d)&&d>0&&m>=38&&m<=82);if(i)assert.ok(t>=v.notes[i-1][0]+v.notes[i-1][1])}}
assert.equal(plan.events.length,898);assert.ok(Math.abs(plan.length-158.48)<1e-9);
let concurrent=0;for(const e of plan.events)concurrent=Math.max(concurrent,plan.events.filter(n=>n.t<=e.t&&e.t<n.t+n.d-1e-8).length);assert.equal(concurrent,4);
const calls=[];fg.fugueSchedule({master:{gain:{}},voice(...a){calls.push(a)}},fg.FUGUE,plan);assert.equal(calls.length,898);assert.ok(calls.every(a=>a.slice(0,4).every(Number.isFinite)));
const parts=fg.midiDemo(fg.FUGUE);assert.equal(parts.length,4);assert.deepEqual(Array.from(parts,p=>p.program),[40,41,42,43]);for(let i=0;i<4;i++){assert.deepEqual(Array.from(parts[i].notes,n=>[n.t*8,n.d*8,n.m]),Array.from(voices[i].notes,n=>Array.from(n)));assert.equal(Buffer.from(fg.midiEncode([parts[i]],120)).readUInt16BE(10),2)}
assert.equal(Buffer.from(fg.midiEncode(parts,120)).readUInt16BE(10),5);assert.throws(()=>fg.demoSeeds(fg.FUGUE),/monophonic/);
console.log(JSON.stringify({fugue:'passed',bars:78,voices:4,notes:898,maxPolyphony:concurrent,scoreDuration:156,renderDuration:plan.length}));
}


{
const so=vm.runInNewContext(script.slice(0,end)+'\n({DEMOS,COVERS,songEvents,songBase,songPatch,songChord,songEstimateKey,songImported,songUploadPlan,songTranscribe,songPitchFrame,demoPlan,midiDemo,midiEncode})',{crypto:webcrypto,setTimeout});
for(const d of [...so.DEMOS,...so.COVERS]){const events=so.songEvents(d),cfg=so.songBase(d);assert.ok(events.length>0);for(const e of events.filter(e=>!e.k)){const p=so.songPatch(d,e,cfg),b=so.songPatch(d,e,{...cfg,mix:1,key:(cfg.key+2)%12});assert.equal(p.m,e.m);assert.equal(b.m,e.m+2);assert.ok(p.ps.every(Number.isFinite)&&p.amp>0&&p.attack>0&&p.release>0);assert.ok(b.ps.every(Number.isFinite))}if(!d.cover){const lead=events.filter(e=>e.part==='Lead');assert.equal(lead.length,64);assert.deepEqual(Array.from(lead,e=>e.m),Array.from(so.demoPlan(d).events,e=>e.m))}}
const demo=so.DEMOS[29],ev=so.songEvents(demo).find(e=>e.part==='Accompaniment'),cfg=so.songBase(demo);assert.ok(so.songPatch(demo,ev,{...cfg,h:1}).amp>so.songPatch(demo,ev,{...cfg,h:0}).amp);
const signal=Float32Array.from({length:16000},(_,i)=>.32*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000));
const notes=await so.songTranscribe(signal);assert.deepEqual(Array.from(notes,n=>n.midi),[69,72]);const upload=so.songImported('Fixture',notes),p=so.songUploadPlan(upload),parts=so.midiDemo(upload);assert.equal(p.events.length,2);assert.ok(parts.some(p=>p.name==='Lead')&&parts.some(p=>p.name==='Accompaniment'));assert.equal(Buffer.from(so.midiEncode(parts,120)).readUInt16BE(10),parts.length+1);
console.log(JSON.stringify({songEngine:'passed',catalog:34,melodiesPreserved:true,transpose:true,backingBalance:true,uploadNotes:notes.length}));
}


{
const m=vm.runInNewContext(script.slice(0,end)+'\n({songAnalyzeMelody,songChooseChannel,songSpectrumPitch})',{crypto:webcrypto,setTimeout});
const mix=Float32Array.from({length:16000},(_,i)=>.24*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000)+.07*Math.sin(2*Math.PI*110*i/8000)+.05*Math.sin(2*Math.PI*220*i/8000));
const picked=m.songChooseChannel([mix,Float32Array.from(mix,x=>-x)],8000,0,2);assert.equal(picked.channel,0);assert.ok(picked.rms>.1);
const result=await m.songAnalyzeMelody(picked.samples,'mixed');assert.deepEqual(Array.from(result.notes,n=>n.midi),[69,72]);assert.ok(result.coverage>.8&&result.confidence>0&&result.confidence<1);
const silent=await m.songAnalyzeMelody(new Float32Array(16000),'auto');assert.equal(silent.notes.length,0);assert.equal(silent.coverage,0);
await assert.rejects(()=>m.songAnalyzeMelody(mix,'mixed',()=>{},()=>true),/cancelled/);
console.log(JSON.stringify({mixedAudio:'passed',stereoCancellation:true,notes:result.notes.map(n=>n.midi),coverage:result.coverage,silenceRejected:true,cancellation:true}));
}


{
const {songMp4Audio}=vm.runInNewContext(script.slice(0,end)+'\n({songMp4Audio})',{crypto:webcrypto});
const box=(type,...parts)=>{const payload=Buffer.concat(parts);const b=Buffer.alloc(8);b.writeUInt32BE(payload.length+8);b.write(type,4);return Buffer.concat([b,payload])};
const track=type=>{const h=Buffer.alloc(12);h.write(type,8);return box('trak',box('mdia',box('hdlr',h)))};
const file=Buffer.concat([box('ftyp',Buffer.from('isom0000')),box('moov',track('vide'),track('soun')),box('mdat',Buffer.alloc(24))]);
const buf=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),r=songMp4Audio(buf);assert.equal(r.extracted,true);assert.equal(r.tracks,1);assert.equal(Buffer.from(r.buffer).length,file.length);assert.equal(Buffer.from(r.buffer).indexOf('free'),file.indexOf('trak'));assert.equal(Buffer.from(r.buffer).indexOf('soun'),file.indexOf('soun'));assert.equal(Buffer.from(r.buffer).indexOf('mdat'),file.indexOf('mdat'));
const silent=Buffer.concat([box('ftyp',Buffer.from('isom0000')),box('moov',track('vide'))]);assert.throws(()=>songMp4Audio(silent.buffer.slice(silent.byteOffset,silent.byteOffset+silent.byteLength)),/no audio track/);
const broken=Buffer.from(file);broken.writeUInt32BE(0xffffffff,0);assert.throws(()=>songMp4Audio(broken.buffer.slice(broken.byteOffset,broken.byteOffset+broken.byteLength)),/Invalid MP4 box size/);
assert.equal(songMp4Audio(new Uint8Array(40).buffer),null);
console.log(JSON.stringify({mp4Audio:'passed',nonAudioTracksRemoved:true,offsetsPreserved:true,silentVideoRejected:true,malformedBoxesRejected:true}));
}


{
const p=vm.runInNewContext(script.slice(0,end)+'\n({performanceVector,padHarmony,padBacking,padTensionPitch,conConfig,conNew,conCue,conNote,conValidate,conSchedule,conState,fixedSeed,midiConductor,midiEncode,DEMOS,songEvents,songBase,songPatch,songDrumAmp})',{crypto:webcrypto});
const cfg={text:'wisdom calm',a:'Luminous',b:'Folk',mix:.4,h:.82,key:2,bpm:96,volume:.75,auto:false};
const x=p.performanceVector({...cfg,fx:{words:[['wisdom',2],['calm',0]]}}),y=p.performanceVector({...cfg,fx:{words:[['wisdom',0],['calm',2]]}});
assert.ok(x.weights.Luminous>y.weights.Luminous&&y.weights.Contemplative>x.weights.Contemplative);
const u={...cfg,text:'quux',fx:{words:[['quux',0]]}},v={...u,fx:{words:[['quux',2]]}};assert.notEqual(p.performanceVector(u).bright,p.performanceVector(v).bright);
assert.equal(p.padHarmony({...cfg,fx:{tension:.9,backing:.7}}),.09999999999999998);assert.equal(p.padBacking({...cfg,fx:{tension:.9,backing:.7}}),.7);
assert.throws(()=>p.conConfig({...cfg,fx:{backing:2}}),/Invalid modulation/);assert.throws(()=>p.conConfig({...cfg,fx:{words:[['calm',3]]}}),/Invalid word/);
const seed=p.fixedSeed(Array.from({length:16},(_,i)=>i%12),17),score=p.conNew(seed,cfg);p.conNote(score,.04);p.conCue(score,{...cfg,fx:{backing:0,tension:.8,bright:.9,drum:0,words:[['calm',2]]}},.1);p.conNote(score,.3525);assert.deepEqual(JSON.parse(JSON.stringify(p.conValidate(score))),JSON.parse(JSON.stringify(score)));assert.ok(p.midiEncode(p.midiConductor(score),96).length>20);
const demo=p.DEMOS[29],base=p.songBase(demo),events=p.songEvents(demo),lead=events.find(e=>e.part==='Lead'),back=events.find(e=>e.part==='Accompaniment');
assert.equal(p.songPatch(demo,lead,{...base,fx:{backing:0,tension:1}}).m,lead.m);assert.equal(p.songPatch(demo,back,{...base,fx:{backing:0}}).amp,0);const t=p.songPatch(demo,back,{...base,fx:{tension:1}});assert.ok([1,11].includes(((Math.round(t.m-back.anchor)%12)+12)%12));assert.equal(p.songPatch(demo,lead,{...base,fx:{pulse:0}}).gate,.45);
assert.equal(p.songDrumAmp(demo,{amp:.05}, {...base,fx:{drum:0}}),0);
console.log(JSON.stringify({assignablePad:'passed',weightedWords:true,unknownVariation:true,independentBackingTension:true,scoreRoundtrip:true,leadPreserved:true,percussionMute:true}));
}


{
const p=vm.runInNewContext(script.slice(0,end)+'\n({songAnalyzePolyphonic,songFromTranscription,songValidateTranscription,songEvents,midiDemo,midiEncode})',{crypto:webcrypto,setTimeout});
const mix=Float32Array.from({length:16000},(_,i)=>.22*Math.sin(2*Math.PI*110*i/8000)+.18*Math.sin(2*Math.PI*261.626*i/8000)+.16*Math.sin(2*Math.PI*(i<8000?440:523.251)*i/8000)+.035*Math.sin(2*Math.PI*220*i/8000));
const r=await p.songAnalyzePolyphonic(mix);const pitches=Array.from(new Set(r.notes.map(n=>n.midi))).sort((a,b)=>a-b);assert.deepEqual(pitches,[45,60,69,72]);assert.equal(r.maxSimultaneous,3);assert.ok(r.polyphony>.8);
const d=p.songFromTranscription({version:'akashic-transcription-1',title:'Fixture',duration:2,method:'polyphonic',tracks:r.tracks});
const events=p.songEvents(d);assert.equal(events.length,r.notes.length);assert.equal(p.midiDemo(d).length,3);assert.equal(p.midiDemo(d).flatMap(t=>t.notes).length,r.notes.length);assert.ok(p.midiEncode(p.midiDemo(d),120).length>100);
assert.throws(()=>p.songValidateTranscription({version:'akashic-transcription-1',title:'bad',duration:1,tracks:[{name:'bad',program:0,notes:[{midi:200,start:0,duration:.5,velocity:80}]}]}),/Invalid MIDI note/);
assert.equal((await p.songAnalyzePolyphonic(new Float32Array(8000))).notes.length,0);
await assert.rejects(()=>p.songAnalyzePolyphonic(mix,()=>{},()=>true),/cancelled/);
console.log(JSON.stringify({polyphonic:'passed',pitches,simultaneous:r.maxSimultaneous,detectedOnly:true,tracks:3,bundleValidation:true}));
}


{
const p=vm.runInNewContext(script.slice(0,end)+'\n({createLiveTranscriber,songFromTranscription,songTranscriptionMidi,midiEncode})',{crypto:webcrypto,setTimeout});
for(const rate of [16000,44100,48000]){
 const frames=[];const engine=p.createLiveTranscriber(rate,{onFrame:f=>frames.push(f)});let simultaneous=0;const signal=i=>.22*Math.sin(2*Math.PI*110*i/rate)+.18*Math.sin(2*Math.PI*261.626*i/rate)+.16*Math.sin(2*Math.PI*(i<rate?440:523.251)*i/rate)+.035*Math.sin(2*Math.PI*220*i/rate);
 for(let i=0;i<rate*2;i+=1024){const b=Float32Array.from({length:Math.min(1024,rate*2-i)},(_,j)=>signal(i+j));engine.feed([b,Float32Array.from(b,x=>-x)]);simultaneous=Math.max(simultaneous,engine.snapshot().active.length)}
 assert.equal(simultaneous,3);assert.ok(frames.some(f=>f.time<1&&f.active.includes(45)&&f.active.includes(60)&&f.active.includes(69)));
 const r=engine.finish();assert.ok(Math.abs(r.duration-2)<.001);assert.deepEqual(Array.from(r.notes.map(n=>n.midi)).sort((a,b)=>a-b),[45,60,69,72]);assert.ok(Math.abs(r.notes.find(n=>n.midi===72).start-1)<.12);assert.ok(r.notes.every(n=>n.start+n.duration<=r.duration+.000001));
 assert.equal(engine.feed([new Float32Array(160)]),false);assert.deepEqual(JSON.parse(JSON.stringify(engine.finish())),JSON.parse(JSON.stringify(r)));
 const d=p.songFromTranscription({version:'akashic-transcription-1',title:'live fixture',duration:r.duration,method:'polyphonic',tracks:r.tracks});assert.ok(p.midiEncode(p.songTranscriptionMidi(d),120).length>100);
}
const silence=p.createLiveTranscriber(48000);silence.feed([new Float32Array(48000)]);assert.equal(silence.finish().notes.length,0);
console.log(JSON.stringify({streamingTranscription:'passed',rates:[16000,44100,48000],simultaneous:3,expectedNotes:4,stereoCancellation:true,sourceClock:true,silenceRejected:true,idempotentStop:true}));
}
