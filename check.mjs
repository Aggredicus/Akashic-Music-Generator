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
