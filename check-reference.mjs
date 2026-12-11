import assert from 'node:assert/strict';
import {referenceURL,pitchFrame,resample,transcribe,midiFile} from './reference-lab.mjs';
const id='dQw4w9WgXcQ',canonical='https://www.youtube.com/watch?v='+id;
for(const u of ['https://youtu.be/'+id+'?is=pK1gTw_6XTNIN1zt',canonical,'https://music.youtube.com/watch?v='+id,'https://www.youtube.com/shorts/'+id])assert.deepEqual(referenceURL(u),{id,url:canonical});
for(const u of ['javascript:alert(1)','https://youtu.be.evil.example/'+id,'https://evil.example/?v='+id,'http://youtu.be/'+id,'https://user@youtu.be/'+id,'https://youtu.be:8443/'+id,'https://www.youtube.com/watch?v='+id+'&v=abcdefghijk','https://youtu.be/short','https://youtu.be/'+id+'/extra'])assert.throws(()=>referenceURL(u));
for(const [hz,midi] of [[110,45],[220,57],[440,69],[523.251,72],[880,81]]){const frame=Float32Array.from({length:512},(_,i)=>.3*Math.sin(2*Math.PI*hz*i/8000));const r=pitchFrame(frame);assert.equal(r.midi,midi);assert.ok(Math.abs(r.frequency/hz-1)<.02)}
assert.equal(pitchFrame(new Float32Array(512)),null);
const x=Float32Array.from({length:16000},(_,i)=>i<6400?.3*Math.sin(2*Math.PI*440*i/8000):i>=8000&&i<14400?.3*Math.sin(2*Math.PI*523.251*i/8000):0);
const notes=await transcribe(x);assert.deepEqual(notes.map(n=>n.midi),[69,72]);assert.ok(Math.abs(notes[1].start-1)<.08);
const stereo=Float32Array.from({length:44100},(_,i)=>.3*Math.sin(2*Math.PI*220*i/44100));const y=resample([stereo,stereo],44100,0,1);assert.equal(y.length,8000);assert.equal(pitchFrame(y.subarray(0,512)).midi,57);
const parts=[{name:'Lead',program:0,notes},{name:'Second',program:40,notes}];const b=Buffer.from(midiFile(parts));assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt16BE(8),1);assert.equal(b.readUInt16BE(10),3);assert.equal(b.readUInt16BE(12),960);assert.equal(Buffer.from(midiFile([parts[0]])).readUInt16BE(10),2);
assert.throws(()=>midiFile([{name:'bad',program:0,notes:[{midi:128,start:0,duration:1,velocity:80}]}]));assert.throws(()=>resample([stereo],44100,0,181));
console.log(JSON.stringify({referenceLab:'passed',notes,tracks:3,sourceLinksValidated:true,localOnly:true}));
