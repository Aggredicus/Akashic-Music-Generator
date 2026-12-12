/* Timbre-guided separation, no network or trained model. Sparse nonnegative
   harmonic dictionary fitting and mixture-phase soft masks. Mono 16 kHz. */
const ISO_RATE=16000,ISO_N=4096,ISO_HOP=512,ISO_BINS=ISO_N/2+1,ISO_HARMONICS=12;
const ISO_PRESETS={
 'Flute-like':[1,.16,.08,.04,.02,.01,.01,.01,.005,.005,.003,.003],
 'Reed-like':[1,.12,.64,.08,.30,.05,.16,.03,.08,.02,.04,.01],
 'Bowed-like':[1,.80,.62,.48,.38,.30,.24,.19,.15,.12,.10,.08],
 'Plucked-like':[1,.48,.30,.16,.12,.08,.045,.03,.02,.015,.01,.008],
 'Brass-like':[1,.90,.85,.72,.65,.52,.44,.36,.29,.23,.18,.14]
};
function isoFFT(re,im,inverse=false){
 const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len*=2){const a=(inverse?2:-2)*Math.PI/len,cr=Math.cos(a),ci=Math.sin(a);for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){const p=i+j,q=p+len/2,r=re[q]*wr-im[q]*wi,s=re[q]*wi+im[q]*wr;re[q]=re[p]-r;im[q]=im[p]-s;re[p]+=r;im[p]+=s;const t=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=t}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
const isoWindow=Float64Array.from({length:ISO_N},(_,i)=>Math.sin(Math.PI*(i+.5)/ISO_N));
function isoFrame(x,start){const re=new Float64Array(ISO_N),im=new Float64Array(ISO_N);for(let i=0;i<ISO_N;i++)re[i]=(x[start+i]||0)*isoWindow[i];isoFFT(re,im);return{re,im,mag:Float64Array.from(re.subarray(0,ISO_BINS),(v,i)=>Math.hypot(v,im[i]))}}
function isoHz(m){return 440*2**((m-69)/12)}
function isoProfile(raw){if(!raw||!Number.isFinite(raw.min??36)||!Number.isFinite(raw.max??96)||typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>64||!Array.isArray(raw.harmonics)||raw.harmonics.length!==ISO_HARMONICS||!raw.harmonics.every(v=>Number.isFinite(v)&&v>=0&&v<=1000)||Math.max(...raw.harmonics)<=0)throw Error('Invalid harmonic fingerprint');const peak=Math.max(...raw.harmonics);return{name:raw.name,harmonics:raw.harmonics.map(v=>v/peak),origin:['reference','discovered'].includes(raw.origin)?raw.origin:'illustrative',min:Math.max(36,Math.min(96,Math.round(raw.min??36))),max:Math.max(36,Math.min(96,Math.round(raw.max??96)))}}
function isoResample(channels,rate,start=0,duration=30){if(!channels.length||channels.length>8||!Number.isFinite(rate)||rate<8000||rate>192000||!Number.isFinite(start)||start<0||!Number.isFinite(duration)||duration<=0||duration>60)throw Error('Invalid audio range');const first=Math.floor(start*rate),last=Math.min(channels[0].length,first+Math.floor(duration*rate));if(last<=first)throw Error('Empty excerpt');const out=new Float32Array(Math.floor((last-first)*ISO_RATE/rate));let mix=0,energies=channels.map(()=>0);for(let i=first;i<last;i+=8){let s=0;channels.forEach((ch,j)=>{s+=ch[i];energies[j]+=ch[i]**2});mix+=(s/channels.length)**2}const strongest=energies.indexOf(Math.max(...energies)),use=energies[strongest]>6.25*mix?[channels[strongest]]:channels;
 for(let i=0;i<out.length;i++){const a=first+i*rate/ISO_RATE,b=Math.min(last,first+(i+1)*rate/ISO_RATE);let sum=0,weight=0;for(let j=Math.floor(a);j<Math.ceil(b);j++){const w=Math.max(0,Math.min(b,j+1)-Math.max(a,j));for(const ch of use)sum+=w*(ch[j]||0);weight+=w*use.length}out[i]=sum/Math.max(weight,1e-12)}return out}
function isoLearn(x,midi,name){if(!Number.isInteger(midi)||midi<36||midi>96||x.length<ISO_N)throw Error('Reference needs a sustained known note (MIDI 36–96)');const f=isoHz(midi)*ISO_N/ISO_RATE,sums=Array(ISO_HARMONICS).fill(0);let count=0;for(let i=0;i+ISO_N<=x.length;i+=ISO_N/2){const {mag}=isoFrame(x,i),peaks=sums.map((_,h)=>{const k=Math.round((h+1)*f);return k+2<ISO_BINS?Math.max(mag[k-1],mag[k],mag[k+1]):0});if(peaks[0]<.5)continue;const max=Math.max(...peaks);for(let h=0;h<sums.length;h++)sums[h]+=peaks[h]/max;count++}if(!count)throw Error('No strong fundamental at the specified reference pitch');return isoProfile({name,harmonics:sums.map(v=>v/count),origin:'reference'})}
function isoDictionary(profiles){const dict=[];for(let source=0;source<profiles.length;source++){const p=profiles[source];for(let midi=p.min;midi<=p.max;midi++){const f=isoHz(midi)*ISO_N/ISO_RATE,map=new Map();for(let h=1;h<=ISO_HARMONICS;h++){const center=h*f,a=p.harmonics[h-1];if(center>=ISO_BINS-2||a<.003)continue;for(let k=Math.max(1,Math.floor(center)-2);k<=Math.min(ISO_BINS-1,Math.ceil(center)+2);k++){const v=a*Math.exp(-.5*((k-center)/.83)**2);map.set(k,(map.get(k)||0)+v)}}const bins=Int32Array.from(map.keys()),values=Float64Array.from(map.values()),norm=Math.sqrt(values.reduce((s,v)=>s+v*v,0));if(norm>0){for(let j=0;j<values.length;j++)values[j]/=norm;dict.push({source,midi,bins,values,f})}}}return dict}
function isoFit(mag,dict,threshold=.08,voices=8){
 const peak=mag.reduce((a,b)=>Math.max(a,b),0);if(peak<.12)return[];const residual=Float64Array.from(mag),chosen=new Map(),dot=(d)=>{let s=0;for(let j=0;j<d.bins.length;j++)s+=residual[d.bins[j]]*d.values[j];return s};
 // Match harmonic shapes, then jointly refit nonnegative amplitudes. A
 // fundamental gate limits hallucinated subharmonics. Do not force a label.
 const fundamentals=new Set();for(let k=2;k<mag.length-1;k++){if(mag[k]<peak*threshold*.55||mag[k]<mag[k-1]||mag[k]<=mag[k+1])continue;const a=Math.log(Math.max(mag[k-1],1e-12)),b=Math.log(Math.max(mag[k],1e-12)),c=Math.log(Math.max(mag[k+1],1e-12)),den=a-2*b+c,f=(k+(den?Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0))*ISO_RATE/ISO_N,m=Math.round(69+12*Math.log2(f/440));fundamentals.add(m)}const pool=dict.filter(d=>fundamentals.has(d.midi));
 const update=(d,delta)=>{for(let j=0;j<d.bins.length;j++)residual[d.bins[j]]-=delta*d.values[j]};
 for(let i=0;i<voices;i++){let best=null,value=peak*threshold;for(const d of pool){if(chosen.has(d))continue;const score=dot(d);if(score>value){value=score;best=d}}if(!best)break;chosen.set(best,value);update(best,value);
  for(let pass=0;pass<3;pass++)for(const [d,a] of chosen){const v=Math.max(0,a+dot(d));chosen.set(d,v);update(d,v-a)}
 }
 return [...chosen].filter(([,a])=>a>=peak*threshold).map(([d,a])=>({d,a}));
}
function isoInverse(re,im,mask,start,out){const r=new Float64Array(ISO_N),q=new Float64Array(ISO_N);for(let k=0;k<ISO_N;k++){const m=mask[k<=ISO_N/2?k:ISO_N-k];r[k]=re[k]*m;q[k]=im[k]*m}isoFFT(r,q,true);for(let i=0;i<ISO_N;i++){const t=start+i;if(t>=0&&t<out.length)out[t]+=r[i]*isoWindow[i]}}
async function isoSeparate(x,raw,{threshold=.08,voices=8,onProgress=()=>{},cancelled=()=>false}={}){
 if(!x.length||x.length>ISO_RATE*60||!Array.isArray(raw)||raw.length<1||raw.length>5||![.04,.08,.14].includes(threshold)||![4,8,12].includes(voices))throw Error('Invalid separation settings');const profiles=raw.map(isoProfile);if(new Set(profiles.map(p=>p.name)).size!==profiles.length||profiles.some(p=>p.min>p.max))throw Error('Unique names and valid pitch ranges required');const dict=isoDictionary(profiles),out=profiles.map(()=>new Float32Array(x.length)),residual=new Float32Array(x.length),norm=new Float64Array(x.length),notes=profiles.map(()=>[]),active=new Map(),fitCounts=profiles.map(()=>0);let totalEnergy=0,unassigned=0,frames=0,limit=Math.ceil(x.length/ISO_HOP);
 const close=(key,a,end)=>{if(a.count>=3){const start=Math.max(0,a.first-ISO_HOP/ISO_RATE/2),stop=Math.min(x.length/ISO_RATE,end);if(stop-start>=.07&&notes[a.source].length<6000)notes[a.source].push({midi:a.midi,start,duration:stop-start,velocity:Math.round(Math.max(1,Math.min(127,30+80*Math.sqrt(a.amp/a.count/Math.max(1,a.peak))))),confidence:null})}active.delete(key)};
 for(let center=0;center<x.length;center+=ISO_HOP){if(cancelled())throw Error('Cancelled');const start=center-ISO_N/2,{re,im,mag}=isoFrame(x,start),fit=isoFit(mag,dict,threshold,voices),models=profiles.map(()=>new Float64Array(ISO_BINS)),seen=new Set(),time=center/ISO_RATE,peak=mag.reduce((a,b)=>Math.max(a,b),0);
  for(const {d,a} of fit){fitCounts[d.source]++;const model=models[d.source];for(let j=0;j<d.bins.length;j++)model[d.bins[j]]+=a*d.values[j];const key=d.source+':'+d.midi;seen.add(key);let r=active.get(key);if(!r){r={source:d.source,midi:d.midi,first:time,last:time,count:0,amp:0,peak:0};active.set(key,r)}r.last=time;r.count++;r.amp+=a;r.peak=Math.max(r.peak,peak)}
  for(const [key,a] of active)if(time-a.last>2.1*ISO_HOP/ISO_RATE)close(key,a,a.last+ISO_HOP/ISO_RATE/2);
  const masks=profiles.map(()=>new Float64Array(ISO_BINS)),remain=new Float64Array(ISO_BINS);for(let k=0;k<ISO_BINS;k++){let sum=0;for(const m of models)sum+=m[k];const unknown=Math.max(0,mag[k]-sum),den=unknown**2+models.reduce((s,m)=>s+m[k]**2,0);let allocated=0;for(let j=0;j<models.length;j++){const v=den?models[j][k]**2/den:0;masks[j][k]=v;allocated+=v}remain[k]=Math.max(0,1-allocated);totalEnergy+=mag[k]**2;unassigned+=mag[k]**2*remain[k]}
  for(let j=0;j<out.length;j++)isoInverse(re,im,masks[j],start,out[j]);isoInverse(re,im,remain,start,residual);for(let i=0;i<ISO_N;i++){const t=start+i;if(t>=0&&t<x.length)norm[t]+=isoWindow[i]**2}
  if(++frames%16===0){onProgress(frames/limit);await new Promise(r=>setTimeout(r,0))}
 }
 for(const [key,a] of active)close(key,a,a.last+ISO_HOP/ISO_RATE/2);
 for(let i=0;i<x.length;i++){const n=Math.max(norm[i],1e-10);for(const y of out)y[i]/=n;residual[i]/=n}
 onProgress(1);return {duration:x.length/ISO_RATE,rate:ISO_RATE,profiles,stems:out,residual,notes:notes.map(ns=>ns.sort((a,b)=>a.start-b.start||a.midi-b.midi)),unassigned:totalEnergy?unassigned/totalEnergy:0,fitCounts}
}
function isoWav(x,rate=ISO_RATE){const b=new ArrayBuffer(44+x.length*2),v=new DataView(b),put=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))};put(0,'RIFF');v.setUint32(4,b.byteLength-8,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,x.length*2,true);for(let i=0;i<x.length;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,x[i]))*32767),true);return b}


/* Exploratory clustering: stable strong harmonic shapes, no instrument-ID claim.
   Reject weak fundamentals and skip candidates explained by a lower peak. */
function isoCosine(a,b){let ab=0,aa=0,bb=0;for(let i=0;i<a.length;i++){ab+=a[i]*b[i];aa+=a[i]**2;bb+=b[i]**2}return ab/Math.sqrt(Math.max(1e-15,aa*bb))}
async function isoDiscover(x,onProgress=()=>{},cancelled=()=>false){
 if(!x.length||x.length>ISO_RATE*60)throw Error('Invalid scan duration');const clusters=[],stride=ISO_N,frames=Math.ceil(x.length/stride);
 for(let center=0,frame=0;center<x.length;center+=stride,frame++){
  if(cancelled())throw Error('Cancelled');const {mag}=isoFrame(x,center-ISO_N/2),peak=mag.reduce((a,b)=>Math.max(a,b),0),peaks=[];
  if(peak>.5)for(let k=15;k<mag.length-2;k++)if(mag[k]>=peak*.18&&mag[k]>mag[k-1]&&mag[k]>=mag[k+1]){const a=Math.log(Math.max(mag[k-1],1e-12)),b=Math.log(mag[k]),c=Math.log(Math.max(mag[k+1],1e-12)),d=a-2*b+c,f=k+(d?Math.max(-.5,Math.min(.5,.5*(a-c)/d)):0),m=Math.round(69+12*Math.log2(f*ISO_RATE/ISO_N/440));if(m>=36&&m<=96&&!peaks.some(p=>{const h=Math.round(f/p.f);return h>=2&&Math.abs(f-h*p.f)<1.4}))peaks.push({f,m,amp:mag[k]})}
  for(const p of peaks.sort((a,b)=>b.amp-a.amp).slice(0,3)){
   const shape=Array.from({length:ISO_HARMONICS},(_,i)=>{const k=Math.round((i+1)*p.f);return k+1<mag.length?Math.max(mag[k-1],mag[k],mag[k+1]):0}),max=Math.max(...shape);if(max<=0||shape[0]<max*.3)continue;for(let j=0;j<shape.length;j++)shape[j]/=max;
   let best=null,similarity=.965;for(const c of clusters){const sim=isoCosine(shape,c.harmonics);if(sim>similarity){best=c;similarity=sim}}
   if(best){for(let j=0;j<shape.length;j++)best.harmonics[j]=(best.harmonics[j]*best.count+shape[j])/(best.count+1);best.count++;best.min=Math.min(best.min,p.m);best.max=Math.max(best.max,p.m)}else if(clusters.length<24)clusters.push({harmonics:shape,count:1,min:p.m,max:p.m});
  }
  if(frame%16===0){onProgress(frame/frames);await new Promise(r=>setTimeout(r,0))}
 }
 onProgress(1);return clusters.filter(c=>c.count>=3).sort((a,b)=>b.count-a.count).slice(0,5).map((c,i)=>{const closest=Object.entries(ISO_PRESETS).map(([name,h])=>({name,similarity:isoCosine(c.harmonics,h)})).sort((a,b)=>b.similarity-a.similarity)[0];return{...isoProfile({name:'Candidate '+(i+1),harmonics:c.harmonics,origin:'discovered',min:Math.max(36,c.min-4),max:Math.min(96,c.max+4)}),origin:'discovered',observations:c.count,closest:closest.name,similarity:closest.similarity}})
}
