
/* Song performance engine: score events, bounded synthesis and local pitch estimation. */
const SONG_STYLE={Luminous:'bowed',Contemplative:'flute',Folk:'pluck',Jazz:'reed',Cinematic:'brass',Electronic:'metal','Raga-inspired':'zither','Blues-inspired':'reed',Experimental:'wood'};
const SONG_PAN={Lead:0,Soprano:-.45,Alto:-.15,Tenor:.17,Bass:.08,Drone:-.34,Accompaniment:.31,Countermelody:-.38,'Octave strings':.43,Percussion:0};

// Choose a coherent diatonic chord for each half-phrase, with cadential tonic return.
// Modal, pentatonic, drone and interlocking traditions keep their original backing rules.
function songChord(d,events,index){const group=events.slice(index,index+8),scale=d.scale;let best=0,score=-Infinity;for(const j of [0,1,3,4,5]){const chord=[0,2,4].map(i=>mod(scale[(j+i)%scale.length]));let fit=group.reduce((a,e)=>{const p=mod(e.m-d.tonic),w=e.d*(e.accent?1.6:1);return a+w*(chord.some(n=>distance(n,p)<.01)?1:chord.some(n=>Math.abs(distance(n,p)-1)<.01)?-.35:.12)},0);fit+=(index%32===24&&j===4?.35:0)+(index>=56&&j===0?1.8:0);if(fit>score){best=j;score=fit}}return best}
function songScaleDegree(scale,i){return scale[mod(i,scale.length)]+12*Math.floor(i/scale.length)}

function songEvents(d){
 const events=[],sink={master:{gain:{}},voice(m,t,len,amp,p,space,attack,release,kind,part='Lead'){events.push({m,t,d:len,amp,p,space,attack,release,kind,part});return {retune(){}}},drum(t,k,amp){events.push({t,k,amp,d:k==='kick'?.21:k==='snare'?.16:.055,part:'Percussion'})}};
 demoSchedule(sink,d);events.sort((a,b)=>a.t-b.t);let anchor=d.tonic;for(const e of events){if(e.part==='Lead'||e.part==='Soprano')anchor=e.m;if(!e.k)e.anchor=anchor}return events;
}
function songBase(d){return {a:d.profile,b:d.profile==='Contemplative'?'Luminous':'Contemplative',mix:0,h:.82,key:mod(d.tonic),bpm:d.bpm,volume:.75,text:''}}
function songPatch(d,e,c){const native=e.kind|| (e.part==='Bass'?'bowed':e.part==='Drone'?'bowed':e.part==='Lead'?d.tone:'pluck'),a=c.a===d.profile?native:SONG_STYLE[c.a]||native,b=c.b===d.profile?native:SONG_STYLE[c.b]||native,blend=clamp(c.mix),vec=performanceVector({...c,text:c.text||''});
 const ps=Array(13).fill(0),put=(kind,w)=>{for(const [r,g] of RESONANT_TIMBRES[kind]?.p||[[1,1]])if(Number.isInteger(r)&&r<=12)ps[r]+=w*g};const semantic=c.fx?.words?.some(([w,x])=>x!==1&&padWordKnown(w)&&padWords(c.text).includes(w));if(semantic){for(const [style,w] of Object.entries(vec.weights))put(style===d.profile?native:SONG_STYLE[style]||native,w)}else{put(a,1-blend);put(b,blend)}
 const bass=e.part==='Bass',lead=e.part==='Lead'||e.part==='Soprano';
 const transpose=mod(c.key-mod(d.tonic)+6)-6,m=lead?e.m+transpose:padTensionPitch(e.m+transpose,(e.anchor??d.tonic)+transpose,c.fx?.tension,e.t),brightness=vec.bright,amount=lead?1:c.fx?.backing!==undefined?c.fx.backing:d.fugue?.62+.38*clamp(c.h):.24+.76*clamp(c.h),decay=(1-blend)*(RESONANT_TIMBRES[a]?.decay||0)+blend*(RESONANT_TIMBRES[b]?.decay||0);
 for(let i=2;i<ps.length;i++)ps[i]*=(.63+.76*brightness)**Math.log2(i);
 return {m,ps,gate:c.fx?.pulse===undefined?1:.45+.55*vec.pulse,amp:e.amp*amount*(bass?1.16:1)*(lead?1.04:1),attack:Math.max(.004,Math.min(.085,(e.attack||.02)*(1.15-.4*vec.motion))),release:Math.min(.55,(e.release||.15)*(1+.55*vec.space)),decay,space:vec.space,pan:SONG_PAN[e.part]||0,body:RESONANT_TIMBRES[blend>.5?b:a]?.body||300,vibrato:decay<.25&&lead?7+6*vec.motion:0}
}
function songDrumAmp(d,e,c){return e.amp*(c.fx?.backing??(.32+.68*c.h))*(c.fx?.drum===undefined?1:c.fx.drum*2)}
function songGraph(ctx){
 const bus=ctx.createGain(),hp=ctx.createBiquadFilter(),sat=ctx.createWaveShaper(),comp=ctx.createDynamicsCompressor(),master=ctx.createGain(),room=ctx.createConvolver(),wet=ctx.createGain(),dry=ctx.createGain();bus.connect(hp);hp.type='highpass';hp.frequency.value=30;hp.connect(sat);sat.curve=resonantCurve(1.45);sat.oversample='2x';sat.connect(comp);comp.threshold.value=-15;comp.knee.value=15;comp.ratio.value=2.6;comp.attack.value=.015;comp.release.value=.18;comp.connect(master);master.gain.value=.75;master.connect(ctx.destination);dry.connect(bus);wet.connect(room);room.connect(bus);wet.gain.value=.18;
 const ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*.72),ctx.sampleRate);let seed=123456;for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/2147483648-1)*Math.pow(1-i/a.length,4)*.18}}room.buffer=ir;const waves=new Map(),noise=noiseBuffer(ctx);let nodes=new Set();
 function route(g,pan,space){const p=ctx.createStereoPanner(),s=ctx.createGain();p.pan.value=clamp(pan,-1,1);g.connect(p);p.connect(dry);p.connect(s);s.gain.value=.18+.42*space;s.connect(wet);return [p,s]}
 function oscVoice(d,e,c,t,len){const q=songPatch(d,e,c);if(q.amp<=0)return;len*=q.gate;const f=midiHz(q.m),parts=q.ps.map((a,i)=>i*f<ctx.sampleRate*.40?a:0),key=parts.map(x=>Math.round(x*100)).join(',');let wave=waves.get(key);if(!wave){wave=ctx.createPeriodicWave(new Float32Array(parts.length),Float32Array.from(parts));if(waves.size>=256)waves.clear();waves.set(key,wave)}
 const o=ctx.createOscillator(),g=ctx.createGain(),body=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),end=t+len+q.release,att=Math.min(q.attack,len*.4);o.setPeriodicWave(wave);o.frequency.value=f;body.type='peaking';body.frequency.value=q.body;body.Q.value=.85;body.gain.value=2.2;lp.type='lowpass';lp.Q.value=.55;lp.frequency.setValueAtTime(Math.min(12500,f*13),t);lp.frequency.exponentialRampToValueAtTime(Math.max(300,Math.min(9500,f*(q.decay>.2?4:9))),t+Math.max(att+.002,len*.7));o.connect(lp);lp.connect(body);body.connect(g);const routeNodes=route(g,q.pan,q.space);
 const amp=Math.max(.00002,q.amp*1.45);g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(amp,t+att);g.gain.exponentialRampToValueAtTime(Math.max(.000015,amp*(q.decay>.2?.33:.82)),t+Math.max(att+.001,len*.85));g.gain.exponentialRampToValueAtTime(.00001,end);
 let lfo=null,vg=null;if(q.vibrato&&len>.18){lfo=ctx.createOscillator();vg=ctx.createGain();lfo.frequency.value=5.1+(e.m%5)*.17;vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(q.vibrato,t+Math.min(.24,len*.6));lfo.connect(vg);vg.connect(o.detune);lfo.start(t);lfo.stop(end+.01);nodes.add(lfo);lfo.onended=()=>{nodes.delete(lfo);lfo.disconnect();vg.disconnect()}}
 nodes.add(o);o.onended=()=>{nodes.delete(o);for(const n of [o,g,lp,body,...routeNodes])n.disconnect()};o.start(t);o.stop(end+.012);
 }
 function drum(e,c,t,len){if(songDrumAmp(null,e,c)<=0)return;const g=ctx.createGain(),routeNodes=route(g,e.k==='hat'?.25:e.k==='snare'?-.14:0,.12),a=Math.max(.00002,songDrumAmp(null,e,c)*1.3),end=t+Math.max(.025,len);let o,filter;if(e.k==='kick'){o=ctx.createOscillator();o.frequency.setValueAtTime(105,t);o.frequency.exponentialRampToValueAtTime(44,t+Math.min(.13,len*.8));o.connect(g)}else{o=ctx.createBufferSource();o.buffer=noise;filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=e.k==='hat'?7300:1750;filter.Q.value=.7;o.connect(filter);filter.connect(g)}g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(a,t+.003);g.gain.exponentialRampToValueAtTime(.00001,end);nodes.add(o);o.onended=()=>{nodes.delete(o);for(const n of [o,g,...routeNodes])n.disconnect();filter?.disconnect()};o.start(t);o.stop(end+.01)}
 return {master,event(d,e,c,t,len){if(e.k)drum(e,c,t,len);else oscVoice(d,e,c,t,len)},stop(){for(const o of nodes)try{o.stop()}catch{}nodes.clear()}}
}
async function songOffline(d,c=songBase(d)){
 const p=demoPlan(d),ratio=d.bpm/c.bpm,length=p.length*ratio,ctx=new OfflineAudioContext(2,Math.ceil(length*44100),44100),g=songGraph(ctx);g.master.gain.value=clamp(c.volume);for(const e of songEvents(d))g.event(d,e,c,e.t*ratio,e.d*ratio);return ctx.startRendering();
}
function songEstimateKey(notes){const hist=Array(12).fill(0);for(const n of notes)hist[mod(n.midi)]+=n.duration;let best={key:0,scale:[0,2,4,5,7,9,11],score:-Infinity};for(const scale of [[0,2,4,5,7,9,11],[0,2,3,5,7,8,10]])for(let key=0;key<12;key++){const score=hist.reduce((s,w,i)=>s+w*(scale.includes(mod(i-key))?1:-1),0)+.3*hist[key]+.15*hist[mod(key+7)];if(score>best.score)best={key,scale,score}}return best}
function songImported(name,notes){if(!notes.length||notes.length>3000)throw Error('No stable melodic notes found');const k=songEstimateKey(notes);return {id:35,cover:true,uploaded:true,title:name.slice(0,72),tradition:'Local audio estimate',arrangement:'Generated melodic cover',tonic:60+k.key,bpm:120,scale:k.scale,tone:'bowed',backing:'generated harmony',profile:'Luminous',description:'Estimated dominant melody; new harmonic accompaniment, not a full transcription',notes:notes.map(n=>({...n}))}}
function songUploadPlan(d){if(d.transcription){const events=d.transcription.tracks.flatMap(t=>t.notes.map((n,i)=>({m:n.midi,t:.08+n.start,d:n.duration,i,part:t.part,track:t.name,velocity:n.velocity,accent:false}))).sort((a,b)=>a.t-b.t);return {events,pulse:.25,length:d.transcription.duration+2.18,phrases:[]}}const events=d.notes.map((n,i)=>({m:n.midi,t:.08+n.start,d:n.duration,i,accent:i%4===0}));return {events,pulse:.25,length:Math.max(...events.map(e=>e.t+e.d))+2.1,phrases:[]}}
function songUploadSchedule(audio,d,p=songUploadPlan(d)){const tim=DEMO_TIMBRES[d.tone];audio.master.gain.value=.68;if(d.transcription){for(const e of p.events){const part=e.part,tone=part==='Bass'?'bowed':part==='Lead'?'flute':'pluck',t=DEMO_TIMBRES[tone]||tim;audio.voice(e.m,e.t,e.d,.11*(e.velocity/127),t.p,t.space,t.attack,t.release,tone,part)}return p}for(const e of p.events)audio.voice(e.m,e.t,e.d*.93,.12,tim.p,tim.space,tim.attack,tim.release,d.tone,'Lead');const last=p.length-2.1;for(let t=.08;t<last;t+=2){const melody=p.events.filter(e=>e.t<t+2&&e.t+e.d>t);if(!melody.length)continue;let best=[0,2,4],score=-Infinity;for(const j of [0,3,4,5]){const chord=[0,2,4].map(i=>d.scale[(j+i)%7]+12*Math.floor((j+i)/7));const fit=melody.reduce((s,e)=>s+e.d*(chord.some(x=>mod(x)===mod(e.m-d.tonic))?1:0),0);if(fit>score){best=chord;score=fit}}const len=Math.min(1.85,last-t);if(len<.06)continue;audio.voice(d.tonic-24+best[0],t,len,.06,[[1,.85],[2,.13]],.2,.02,.15,'bowed','Bass');for(const n of best)audio.voice(d.tonic-12+n,t,len,.024,[[1,.8],[2,.2]],.35,.04,.22,'pluck','Accompaniment')}return p}

const SONG_RATE=8000,SONG_FRAME=512,SONG_HOP=160,SONG_MIN=8,SONG_MAX=123;
function songPitchFrame(x){
 if(x.length!==SONG_FRAME)throw Error('Invalid frame');let mean=0,ss=0;for(const v of x){if(!Number.isFinite(v))throw Error('Invalid sample');mean+=v;ss+=v*v}mean/=SONG_FRAME;const rms=Math.sqrt(Math.max(0,ss/SONG_FRAME-mean*mean));if(rms<.003)return null;
 const d=new Float64Array(SONG_MAX+2);let sum=0;for(let lag=1;lag<=SONG_MAX+1;lag++){let z=0;for(let j=0;j<SONG_FRAME-SONG_MAX-1;j++){const a=x[j]-x[j+lag];z+=a*a}sum+=z;d[lag]=sum?z*lag/sum:1}
 let lag=SONG_MIN;while(lag<=SONG_MAX){if(d[lag]<.15){while(lag<SONG_MAX&&d[lag+1]<d[lag])lag++;break}lag++}if(lag>SONG_MAX)return null;
 const a=d[lag-1],b=d[lag],c=d[lag+1],den=a-2*b+c,shift=den?Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0,f=SONG_RATE/(lag+shift),m=69+12*Math.log2(f/440);
 return {midi:Math.round(m),frequency:f,confidence:1-b,rms};
}
function songResample(channels,rate,start=0,duration=180){
 if(!Array.isArray(channels)||!channels.length||channels.length>8||!Number.isFinite(rate)||rate<8000||rate>192000||!Number.isFinite(start)||start<0||!Number.isFinite(duration)||duration<=0||duration>180)throw Error('Invalid audio range');
 const length=channels[0].length;if(!channels.every(c=>c.length===length))throw Error('Channel mismatch');const first=Math.floor(start*rate),last=Math.min(length,first+Math.floor(duration*rate));if(first>=last)throw Error('Empty audio range');
 const n=Math.floor((last-first)*SONG_RATE/rate),out=new Float32Array(n);for(let i=0;i<n;i++){const a=first+Math.floor(i*rate/SONG_RATE),b=Math.min(last,first+Math.floor((i+1)*rate/SONG_RATE));let s=0;for(let j=a;j<b;j++)for(const ch of channels)s+=ch[j];out[i]=s/Math.max(1,(b-a)*channels.length)}return out;
}
async function songTranscribe(x,minimum=.10,onProgress=()=>{}){
 if(x.length>SONG_RATE*180||!Number.isFinite(minimum)||minimum<.06||minimum>1)throw Error('Audio range exceeds limit');const frames=[];for(let i=0;i+SONG_FRAME<=x.length;i+=SONG_HOP){frames.push(songPitchFrame(x.subarray(i,i+SONG_FRAME)));if(frames.length%200===0){onProgress(i/x.length);await new Promise(r=>setTimeout(r,0))}}
 const notes=[];let run=null;const flush=()=>{if(run&&run.n*SONG_HOP/SONG_RATE>=minimum&&run.midi>=0&&run.midi<=127)notes.push({midi:run.midi,start:run.start*SONG_HOP/SONG_RATE,duration:run.n*SONG_HOP/SONG_RATE,velocity:Math.max(1,Math.min(127,Math.round(35+140*Math.sqrt(run.energy/run.n)))),confidence:run.conf/run.n});run=null};
 for(let i=0;i<frames.length;i++){const f=frames[i];if(!f){flush();continue}if(!run||run.midi!==f.midi){flush();run={midi:f.midi,start:i,n:0,energy:0,conf:0}}run.n++;run.energy+=f.rms;run.conf+=f.confidence}flush();onProgress(1);return notes;
}



/* Mixed-track melody estimate: harmonic salience, not stem separation. A
   confidence gate rejects silence/noise rather than inventing a melody. */
function songSpectrumPitch(x){
 const N=1024;if(x.length!==N)return null;let energy=0,mean=0;for(const v of x){energy+=v*v;mean+=v}mean/=N;const rms=Math.sqrt(Math.max(0,energy/N-mean*mean));if(rms<.003)return null;
 const re=new Float64Array(N),im=new Float64Array(N);for(let i=0,j=0;i<N;i++){re[j]=(x[i]-mean)*(.5-.5*Math.cos(2*Math.PI*i/(N-1)));let b=N>>1;for(;b&&(j&b);b>>=1)j^=b;j^=b}
 for(let len=2;len<=N;len*=2){const half=len/2,theta=-2*Math.PI/len;for(let i=0;i<N;i+=len)for(let j=0;j<half;j++){const a=i+j,b=a+half,c=Math.cos(theta*j),s=Math.sin(theta*j),r=re[b]*c-im[b]*s,m=re[b]*s+im[b]*c;re[b]=re[a]-r;im[b]=im[a]-m;re[a]+=r;im[a]+=m}}
 const mag=Float64Array.from(re.subarray(0,N/2),(v,i)=>Math.hypot(v,im[i]));let total=0,peak=0;for(let i=8;i<mag.length;i++){total+=mag[i]**2;peak=Math.max(peak,mag[i])}if(!total||peak<.1)return null;
 const candidates=[];for(let midi=45;midi<=88;midi++){const f=midiHz(midi),bin=f*N/SONG_RATE;let score=0,power=0;for(let h=1;h<=5&&bin*h<mag.length-2;h++){const k=Math.round(bin*h),a=Math.max(mag[k-1],mag[k],mag[k+1]);score+=a/Math.sqrt(h);power+=a*a}const fundamental=mag[Math.round(bin)];if(fundamental<peak*.07)continue;score*=.6+.4*Math.min(1,fundamental/peak);candidates.push({midi,score,power})}
 candidates.sort((a,b)=>b.score-a.score);const best=candidates[0];if(!best||best.power/total<.095)return null;const other=candidates.find(c=>Math.abs(c.midi-best.midi)>1);const clarity=clamp(best.power/total)*.65+.35*clamp(1-(other?.score||0)/best.score);if(clarity<.14)return null;return {midi:best.midi,frequency:midiHz(best.midi),confidence:clarity,rms}
}
function songChooseChannel(channels,rate,start,duration){
 const mix=songResample(channels,rate,start,duration),rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/Math.max(1,x.length));let best=mix,bestRms=rms(mix),index=-1;
 // Use a single stronger channel only when downmix is severely cancelled.
 if(channels.length>1){for(let i=0;i<channels.length;i++){const x=songResample([channels[i]],rate,start,duration),level=rms(x);if(level>bestRms*2.5&&level>.003){best=x;bestRms=level;index=i}}}return {samples:best,channel:index,rms:bestRms}
}
async function songAnalyzeMelody(x,method='auto',onProgress=()=>{},cancelled=()=>false){
 const stop=()=>{if(cancelled())throw Error('Analysis cancelled')};stop();
 let notes=[],used=method==='mixed'?'mixed':'isolated';
 if(used==='isolated'){notes=await songTranscribe(x,.10,p=>{stop();onProgress(p*(method==='auto'?.45:1),'Estimating isolated melody')});stop();const coverage=notes.reduce((a,n)=>a+n.duration,0)/(x.length/SONG_RATE);if(method==='auto'&&coverage<.23)used='mixed'}
 if(used==='mixed'){const frames=[],hop=320,N=1024;for(let i=0;i+N<=x.length;i+=hop){frames.push(songSpectrumPitch(x.subarray(i,i+N)));if(frames.length%64===0){stop();onProgress((method==='auto'?.45:0)+(method==='auto'?.55:1)*i/x.length,'Estimating dominant melody from mix');await new Promise(r=>setTimeout(r,0))}}
 // 3-frame median with no interpolation across silence.
 const filtered=frames.map((f,i)=>{if(!f)return null;const a=frames[i-1],b=frames[i+1];return a&&b&&a.midi===b.midi&&a.midi!==f.midi?{...f,midi:a.midi}:f});notes=[];let run=null;const flush=()=>{if(run&&run.n>=3)notes.push({midi:run.midi,start:run.start*hop/SONG_RATE,duration:run.n*hop/SONG_RATE,velocity:Math.round(clamp(35+140*Math.sqrt(run.rms/run.n),1,127)),confidence:run.conf/run.n});run=null};for(let i=0;i<filtered.length;i++){const f=filtered[i];if(!f){flush();continue}if(!run||run.midi!==f.midi){flush();run={midi:f.midi,start:i,n:0,rms:0,conf:0}}run.n++;run.rms+=f.rms;run.conf+=f.confidence}flush()}
 stop();onProgress(1,'Analysis complete');return {notes,method:used,coverage:notes.reduce((a,n)=>a+n.duration,0)/(x.length/SONG_RATE),confidence:notes.length?notes.reduce((a,n)=>a+n.confidence*n.duration,0)/notes.reduce((a,n)=>a+n.duration,0):0}
}


/* Phone screen recordings: preserve MP4 byte offsets by replacing non-audio
   track boxes with same-sized free boxes. No video frames are decoded.
   Supports ordinary ISO BMFF recordings with a moov audio track; fragmented
   files are passed to the browser's own decoder. */
function songMp4Audio(buffer){
 const v=new DataView(buffer),length=v.byteLength;if(length<16)return null;
 const four=i=>String.fromCharCode(v.getUint8(i),v.getUint8(i+1),v.getUint8(i+2),v.getUint8(i+3));
 if(four(4)!=='ftyp'&&four(4)!=='moov'&&four(4)!=='wide'&&four(4)!=='free')return null;
 function boxes(start,end){const out=[];let p=start;while(p<end){if(end-p<8)throw Error('Incomplete MP4 box');let size=v.getUint32(p),header=8;const type=four(p+4);if(size===1){if(end-p<16)throw Error('Incomplete MP4 extended box');const hi=v.getUint32(p+8),lo=v.getUint32(p+12);size=hi*4294967296+lo;header=16}else if(size===0)size=end-p;if(!Number.isSafeInteger(size)||size<header||size>end-p)throw Error('Invalid MP4 box size');out.push({type,start:p,body:p+header,end:p+size});p+=size;if(out.length>100000)throw Error('Too many MP4 boxes')}return out}
 const top=boxes(0,length),moov=top.find(b=>b.type==='moov');if(!moov)return null;
 const tracks=boxes(moov.body,moov.end).filter(b=>b.type==='trak'),audio=[],other=[];
 for(const tr of tracks){const mdia=boxes(tr.body,tr.end).find(b=>b.type==='mdia');const h=mdia&&boxes(mdia.body,mdia.end).find(b=>b.type==='hdlr');if(h&&h.end-h.body>=12&&four(h.body+8)==='soun')audio.push(tr);else other.push(tr)}
 if(!audio.length)throw Error('This MP4 recording has no audio track. On your phone, enable device audio when starting screen recording.');
 if(top.some(b=>b.type==='moof')||!other.length)return {buffer,extracted:false,tracks:audio.length};
 // All offsets and chunk tables remain valid. The browser sees only audio
 // tracks; mdat contents are still local and are never rendered as video.
 for(const tr of other){v.setUint32(tr.start+4,0x66726565)}
 return {buffer,extracted:true,tracks:audio.length}
}


/* Local polyphonic note estimation. Register groups are not source-separated
   instruments. Centered Hann analysis, interpolated spectral peaks, harmonic
   suppression, note persistence and actual note timing; no generated pitches. */
const POLY_N=4096,POLY_W=2048,POLY_H=160,POLY_MIN=36,POLY_MAX=96;
function polyWorkspace(){const rev=new Uint16Array(POLY_N),win=new Float64Array(POLY_W),cos=new Float64Array(POLY_N/2),sin=new Float64Array(POLY_N/2);for(let i=0,j=0;i<POLY_N;i++){rev[i]=j;let b=POLY_N>>1;while(b&&(j&b)){j^=b;b>>=1}j^=b}for(let i=0;i<POLY_W;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/(POLY_W-1));for(let i=0;i<POLY_N/2;i++){cos[i]=Math.cos(-2*Math.PI*i/POLY_N);sin[i]=Math.sin(-2*Math.PI*i/POLY_N)}return{rev,win,cos,sin,re:new Float64Array(POLY_N),im:new Float64Array(POLY_N),mag:new Float64Array(POLY_N/2)}}
function polyFrame(x,center,w,sensitivity=.15,maxVoices=6){
 const {rev,win,cos,sin,re,im,mag}=w;re.fill(0);im.fill(0);let energy=0;for(let i=0;i<POLY_W;i++){const s=x[center-POLY_W/2+i]||0;energy+=s*s;re[rev[i]]=s*win[i]}if(energy/POLY_W<.000009)return [];
 for(let len=2;len<=POLY_N;len*=2){const half=len>>1,step=POLY_N/len;for(let i=0;i<POLY_N;i+=len)for(let j=0;j<half;j++){const a=i+j,b=a+half,k=j*step,r=re[b]*cos[k]-im[b]*sin[k],m=re[b]*sin[k]+im[b]*cos[k];re[b]=re[a]-r;im[b]=im[a]-m;re[a]+=r;im[a]+=m}}
 let peak=0;for(let k=0;k<mag.length;k++){mag[k]=Math.hypot(re[k],im[k]);if(k>=13&&k<2000&&mag[k]>peak)peak=mag[k]}if(peak<.15)return[];
 const candidates=[];for(let k=13;k<2000;k++){const amp=mag[k];if(amp<Math.max(.15,peak*sensitivity)||amp<mag[k-1]||amp<=mag[k+1])continue;const a=Math.log(Math.max(mag[k-1],1e-12)),b=Math.log(Math.max(amp,1e-12)),c=Math.log(Math.max(mag[k+1],1e-12)),den=a-2*b+c;const f=(k+(den?clamp(.5*(a-c)/den,-.5,.5):0))*SONG_RATE/POLY_N,m=69+12*Math.log2(f/440),midi=Math.round(m);if(midi<POLY_MIN||midi>POLY_MAX||Math.abs(m-midi)>.46)continue;
 if(candidates.some(p=>{const h=Math.round(f/p.f);return h>=2&&Math.abs(f/p.f-h)<.035*h&&amp<p.amp*.8/Math.pow(f/p.f,.25)}))continue;
 candidates.push({f,midi,amp,confidence:clamp((1-Math.abs(m-midi)/.5)*.5+.5*Math.min(1,amp/peak))})}
 return candidates.sort((a,b)=>b.amp-a.amp).slice(0,maxVoices)
}
async function songAnalyzePolyphonic(x,onProgress=()=>{},cancelled=()=>false,sensitivity=.15,maxVoices=6){
 if(!x.length||x.length>SONG_RATE*180||![.08,.15,.23].includes(sensitivity)||![4,6,8].includes(maxVoices))throw Error('Invalid polyphonic analysis bounds');
 const w=polyWorkspace(),frames=[],length=x.length/SONG_RATE,step=POLY_H/SONG_RATE;
 for(let i=0;i<x.length;i+=POLY_H){if(cancelled())throw Error('Analysis cancelled');frames.push(polyFrame(x,i,w,sensitivity,maxVoices));if(frames.length%64===0){onProgress(i/x.length,'Tracking simultaneous pitches');await new Promise(r=>setTimeout(r,0))}}
 const active=new Map(),notes=[];let covered=0,polyFrames=0,maxSimultaneous=0;
 const finish=(m,r)=>{const start=Math.max(0,r.first*step-step/2),end=Math.min(length,(r.last+1)*step-step/2);if(r.count>=4&&end-start>=.075){notes.push({midi:m,start,duration:end-start,velocity:Math.round(clamp(30+85*Math.sqrt(r.amp/r.count/Math.max(1,r.peak)),1,127)),confidence:r.conf/r.count})}};
 for(let i=0;i<frames.length;i++){const prev=frames[i-1]||[],next=frames[i+1]||[],valid=frames[i].filter(n=>prev.some(p=>p.midi===n.midi)||next.some(p=>p.midi===n.midi));if(valid.length)covered++;if(valid.length>1)polyFrames++;maxSimultaneous=Math.max(maxSimultaneous,valid.length);
 for(const n of valid){let r=active.get(n.midi);if(!r){r={first:i,last:i,count:0,amp:0,peak:0,conf:0};active.set(n.midi,r)}r.last=i;r.count++;r.amp+=n.amp;r.peak=Math.max(r.peak,valid[0].amp);r.conf+=n.confidence}
 for(const [m,r] of active)if(i-r.last>2){finish(m,r);active.delete(m)}}
 for(const [m,r] of active)finish(m,r);
 notes.sort((a,b)=>a.start-b.start||a.midi-b.midi);if(notes.length>12000)throw Error('Too many note events; choose a shorter excerpt or stricter sensitivity');
 const tracks=[{name:'Low register (estimated)',program:33,part:'Bass',notes:[]},{name:'Middle register (estimated)',program:48,part:'Accompaniment',notes:[]},{name:'Upper register (estimated)',program:40,part:'Lead',notes:[]}];
 for(const n of notes)tracks[n.midi<55?0:n.midi<67?1:2].notes.push(n);
 onProgress(1,'Polyphonic estimate complete');return {method:'polyphonic',tracks:tracks.filter(t=>t.notes.length),notes,coverage:covered/frames.length,polyphony:polyFrames/frames.length,maxSimultaneous,confidence:notes.length?notes.reduce((s,n)=>s+n.confidence,0)/notes.length:0}
}
/* Portable result format for local source separation / neural transcription.
   Treat a bundle as untrusted data, never as executable instructions. */
const TRANSCRIPTION_SCHEMA='akashic-transcription-1';
function songValidateTranscription(raw){
 if(!raw||raw.version!==TRANSCRIPTION_SCHEMA||typeof raw.title!=='string'||raw.title.length>160||!Number.isFinite(raw.duration)||raw.duration<=0||raw.duration>180||!Array.isArray(raw.tracks)||raw.tracks.length<1||raw.tracks.length>8)throw Error('Invalid transcription bundle (max 180 seconds and 8 tracks)');
 const names=new Set();let count=0;const tracks=raw.tracks.map(t=>{if(!t||typeof t.name!=='string'||!t.name.trim()||t.name.length>72||names.has(t.name)||!Number.isInteger(t.program)||t.program<0||t.program>127||!Array.isArray(t.notes)||!t.notes.length)throw Error('Invalid MIDI track');names.add(t.name);count+=t.notes.length;if(count>12000)throw Error('Too many note events');return {name:t.name,program:t.program,part:t.part==='Bass'?'Bass':t.part==='Lead'?'Lead':'Accompaniment',notes:t.notes.map(n=>{if(!n||!Number.isInteger(n.midi)||n.midi<0||n.midi>127||!Number.isFinite(n.start)||n.start<0||!Number.isFinite(n.duration)||n.duration<.01||n.start+n.duration>raw.duration+.001||!Number.isInteger(n.velocity)||n.velocity<1||n.velocity>127)throw Error('Invalid MIDI note');return{midi:n.midi,start:n.start,duration:n.duration,velocity:n.velocity,confidence:Number.isFinite(n.confidence)?clamp(n.confidence):null}}).sort((a,b)=>a.start-b.start||a.midi-b.midi)}});return {version:TRANSCRIPTION_SCHEMA,title:raw.title,duration:raw.duration,method:['polyphonic','neural-separated','neural-mix','manual-stems'].includes(raw.method)?raw.method:'manual-stems',tracks}
}
function songFromTranscription(raw){const bundle=songValidateTranscription(raw),notes=bundle.tracks.flatMap(t=>t.notes).sort((a,b)=>a.start-b.start||a.midi-b.midi),k=songEstimateKey(notes);return {id:35,cover:true,uploaded:true,transcription:bundle,title:bundle.title.slice(0,72),tradition:'Local transcription',arrangement:'Detected MIDI notes',tonic:60+k.key,bpm:120,scale:k.scale,tone:'bowed',backing:'Detected tracks only',profile:'Luminous',description:(bundle.method==='polyphonic'?'Estimated register tracks':bundle.method==='neural-separated'?'Imported source-separated estimate':'Imported transcription')+' · '+bundle.tracks.length+' tracks · no generated accompaniment',notes}}
function songTranscriptionMidi(d){return d.transcription.tracks.map(t=>({name:t.name,program:t.program,notes:t.notes.map(n=>({m:n.midi,t:n.start,d:n.duration,velocity:n.velocity}))}))}


/* Incremental multi-pitch capture: fixed-size ring, source-sample clock,
   attack/release hysteresis and bounded recording. Uses the same detector
   as file transcription; no generated notes, audio retention or network. */
function createLiveTranscriber(rate,{sensitivity=.15,maxVoices=6,onFrame=()=>{}}={}){
 if(!Number.isFinite(rate)||rate<8000||rate>192000||![.08,.15,.23].includes(sensitivity)||![4,6,8].includes(maxVoices))throw Error('Invalid live analysis settings');
 const w=polyWorkspace(),ring=new Float32Array(POLY_W),frame=new Float32Array(POLY_W),active=new Map(),notes=[];let write=0,count=0,phase=0,acc=0,accN=0,inputCount=0,frames=0,maxSimultaneous=0,finished=false,limited=false,level=0;
 const limit=180*SONG_RATE,step=POLY_H/SONG_RATE;
 function closeNote(m,r,end){if(r.count<4||notes.length>=12000)return;const start=Math.max(0,r.first-step/2),stop=Math.min(end,r.last+step/2);if(stop-start<.075)return;notes.push({midi:m,start,duration:stop-start,velocity:Math.round(clamp(30+85*Math.sqrt(r.amp/r.count/Math.max(1,r.peak)),1,127)),confidence:r.conf/r.count})}
 function detect(){
  for(let i=0;i<POLY_W;i++)frame[i]=ring[(write+i)%POLY_W];const center=(count-POLY_W/2)/SONG_RATE,found=polyFrame(frame,POLY_W/2,w,sensitivity,maxVoices),seen=new Set();
  for(const n of found){seen.add(n.midi);let r=active.get(n.midi);if(!r){r={first:center,last:center,count:0,amp:0,peak:0,conf:0};active.set(n.midi,r)}r.last=center;r.count++;r.amp+=n.amp;r.peak=Math.max(r.peak,found[0].amp);r.conf+=n.confidence}
  for(const [m,r] of active)if(center-r.last>step*2.1){closeNote(m,r,Math.min(count,limit)/SONG_RATE);active.delete(m)}
  frames++;const current=[...active].filter(([m,r])=>r.count>=4&&seen.has(m)).map(([m])=>m).sort((a,b)=>a-b);maxSimultaneous=Math.max(maxSimultaneous,current.length);onFrame({time:Math.min(count,limit)/SONG_RATE,active:current,completed:notes.length,level});
 }
 function pushSample(s){ring[write]=s;write=(write+1)%POLY_W;count++;if(count>=POLY_W/2&&(count-POLY_W/2)%POLY_H===0)detect()}
 function feed(channels){
  if(finished||limited)return false;if(!Array.isArray(channels)||!channels.length||channels.length>8||!channels.every(c=>c.length===channels[0].length))throw Error('Invalid live audio block');
  const n=channels[0].length;let mixEnergy=0;const energy=Array(channels.length).fill(0);
  for(let i=0;i<n;i++){let sum=0;for(let ch=0;ch<channels.length;ch++){const v=channels[ch][i];sum+=v;energy[ch]+=v*v}mixEnergy+=(sum/channels.length)**2}
  const strongest=energy.indexOf(Math.max(...energy)),useChannel=channels.length>1&&energy[strongest]>mixEnergy*6.25;
  level=Math.sqrt((useChannel?energy[strongest]:mixEnergy)/Math.max(1,n));
  for(let i=0;i<n;i++){
   if(count>=limit||notes.length>=11990){limited=true;break}
   let s=0;if(useChannel)s=channels[strongest][i];else{for(const ch of channels)s+=ch[i];s/=channels.length}
   if(!Number.isFinite(s))s=0;acc+=s;accN++;phase+=SONG_RATE;inputCount++;
   if(phase>=rate){pushSample(acc/accN);phase-=rate;acc=0;accN=0}
  }
  return !limited;
 }
 function snapshot(){const time=Math.min(count,limit)/SONG_RATE;return {time,active:[...active].filter(([,r])=>r.count>=4&&time-POLY_W/(2*SONG_RATE)-r.last<=step*2.1).map(([m,r])=>({midi:m,start:Math.max(0,r.first-step/2),duration:Math.max(.02,Math.min(time,r.last+step/2)-Math.max(0,r.first-step/2)),velocity:Math.round(clamp(30+85*Math.sqrt(r.amp/r.count/Math.max(1,r.peak)),1,127))})),notes:notes.length,frames,maxSimultaneous,level,limited,finished}}
 function finish(){if(finished)return result();const end=Math.min(count,limit)/SONG_RATE;for(let i=0;i<POLY_W/2;i++)pushSample(0);for(const [m,r] of active)closeNote(m,r,end);active.clear();ring.fill(0);frame.fill(0);w.re.fill(0);w.im.fill(0);w.mag.fill(0);acc=0;accN=0;finished=true;notes.sort((a,b)=>a.start-b.start||a.midi-b.midi);for(let i=notes.length-1;i>=0;i--){const n=notes[i];n.duration=Math.min(n.duration,end-n.start);if(n.duration<.075)notes.splice(i,1)}finalTime=end;return result()}
 let finalTime=0;
 function result(){const tracks=[{name:'Low register (estimated)',program:33,part:'Bass',notes:[]},{name:'Middle register (estimated)',program:48,part:'Accompaniment',notes:[]},{name:'Upper register (estimated)',program:40,part:'Lead',notes:[]}];for(const n of notes)tracks[n.midi<55?0:n.midi<67?1:2].notes.push({...n});return {duration:finalTime,method:'polyphonic',tracks:tracks.filter(t=>t.notes.length),notes:notes.map(n=>({...n})),maxSimultaneous}}
 return Object.freeze({feed,finish,snapshot:()=>{const s=snapshot();if(finished)s.time=finalTime;return s},recent:(seconds=8)=>{const time=finished?finalTime:Math.min(count,limit)/SONG_RATE;return notes.filter(n=>n.start+n.duration>=time-seconds).map(n=>({...n}))}});
}
