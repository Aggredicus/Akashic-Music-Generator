/* Workstation integration. All existing engine IDs and handlers remain authoritative. */
const studioMain=document.querySelector('main'),studioStage=$('studioStage');
studioMain.classList.add('studio-shell');
$('stageWheel').append($('wheel'));$('stageNotes').append($('notes'));$('stagePrompt').append($('prompt'));
$('prompt').setAttribute('aria-label','Musical intention');document.querySelector('label[for=prompt]')?.classList.add('deck-decoration');
const studioPanels=[...studioMain.querySelectorAll(':scope > .panel')],studioLayout=studioMain.querySelector('.layout');
const atlasPanel=studioPanels.find(e=>e.querySelector('#play')),treePanel=studioPanels.find(e=>e.querySelector('#prefix')),shapePanel=studioLayout.children[0],topologyPanel=studioLayout.children[1];
const studioGroups={perform:[studioStage],shape:[shapePanel],conduct:[$('conductor')],library:[$('demoLibrary')],explore:[atlasPanel,topologyPanel,treePanel],council:[$('council')],garden:[$('evolution')],learn:[$('researchLab')]};
const studioLists=['conLog','ccRows','ccEvidence','evCards','rlCritics','rlCandidates','rlSpectrum'].map(id=>$(id));
for(const [id,label] of [['conLog','Journal entry'],['ccRows','Critic result'],['ccEvidence','Review evidence'],['evCards','Musical branch'],['rlCritics','Critic agreement'],['rlCandidates','Prediction'],['rlSpectrum','Spectrum']])$(id).dataset.deckLabel=label;
const studioBranches=['ccSetup','ccBody','ccEntry','ccResults'].map(id=>$(id));
$('stageSurface').classList.add('deck-single');$('stageSurface').dataset.deckLabel='Live performance';
const studioDeck=createStudioDeck({main:studioMain,groups:studioGroups,mode:$('studioMode'),page:$('studioPage'),prev:$('studioPrev'),next:$('studioNext'),bar:$('studioBar'),footer:$('studioPager'),initial:'perform',lists:studioLists,branches:studioBranches,onNavigate:key=>{if($('conBlind').checked&&key!=='conduct')queueMicrotask(()=>studioDeck.show('conduct','conBlind'))}});
function studioNavigate(key,target=null){if($('conBlind').checked&&key!=='conduct')return;studioDeck.show(key,target)}
$('conBlind').addEventListener('change',()=>{if($('conBlind').checked)studioNavigate('conduct','conListen');else studioDeck.request()});
$('studioReference').onclick=()=>{if(playing||conMode!=='idle'||demoSource||ccSourceNode){if(!window.confirm('Open the Reference Lab in a new tab? Current music can continue here.'))return}window.open('reference-lab.html','_blank','noopener,noreferrer')};
function studioTransport(){const state=$('studioMode').value,mode=conMode,source=demoSelected();let status=playing?'Atlas playing':mode==='live'?'Conducting · '+$('conClock').textContent:mode!=='idle'?'Session · '+mode:demoSource?'Playing · '+source.title:demoBusy?'Preparing audio':ccSourceNode?'Council audition':'Ready';$('studioNow').textContent=status;$('studioStop').disabled=!(playing||$('play').disabled&&mode==='idle'||mode!=='idle'||demoContext||demoBusy||ccSourceNode);const target=state==='library'?'demoPlay':state==='conduct'?'conStart':'play';$('studioPlay').textContent=state==='library'?'▶ Track':state==='conduct'?'▶ Session':'▶ Play';$('studioPlay').disabled=$('conBlind').checked&&state!=='conduct'||$(target).disabled;$('studioCue').hidden=mode!=='live';$('studioPadHint').textContent=mode==='live'?'Release to cue the session':'Drag to shape live sound';if(studioDrag===null){const c=mode==='live'?conScore.cues.at(-1).c:readConfig();studioPuck(c.mix,c.h)}}
$('studioPlay').onclick=()=>{const w=studioDeck.state().workspace;$(w==='library'?'demoPlay':w==='conduct'?'conStart':'play').click()};
$('studioStop').onclick=()=>{if(conMode!=='idle'&&!$('conStop').disabled)$('conStop').click();if(playing||!$('stop').disabled)$('stop').click();if(demoContext||demoBusy)demoStopAudio();if(ccSourceNode)ccStopAudio();studioTransport()};
function studioPuck(m,h){$('studioPuck').style.left=(m*100)+'%';$('studioPuck').style.top=((1-h)*100)+'%';$('studioPadValue').textContent='Harmony '+Math.round(h*100)+'% · Fusion '+Math.round(m*100)+'% B';$('studioPad').setAttribute('aria-label','Harmony '+Math.round(h*100)+' percent, style B '+Math.round(m*100)+' percent. Arrow keys change values.')}
let studioDrag=null,studioPadPending=null;
function studioSet(m,h,commit=false){m=clamp(m);h=clamp(h);studioPuck(m,h);if(conMode==='live'){studioPadPending={m,h};if(commit){const c=conScore.cues.at(-1).c;conSend(conConfig({...c,mix:m,h}));studioPadPending=null}}else{$('mix').value=Math.round(m*100);$('harmony').value=Math.round(h*100);refresh()}}
function studioPoint(e,commit=false){const b=$('studioPad').getBoundingClientRect();studioSet((e.clientX-b.left)/b.width,1-(e.clientY-b.top)/b.height,commit)}
$('studioPad').onpointerdown=e=>{if(e.button!==0)return;studioDrag=e.pointerId;$('studioPad').setPointerCapture(e.pointerId);studioPoint(e)};
$('studioPad').onpointermove=e=>{if(studioDrag===e.pointerId)studioPoint(e)};
$('studioPad').onpointerup=e=>{if(studioDrag===e.pointerId){studioPoint(e,true);studioDrag=null}};
$('studioPad').onpointercancel=()=>{studioDrag=null;studioPadPending=null};
$('studioPad').onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const c=conMode==='live'?conScore.cues.at(-1).c:readConfig(),step=e.shiftKey?.15:.05;studioSet(c.mix+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),c.h+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0),true)};
for(const [id,prompt] of [['studioWonder','luminous awe cosmic wonder'],['studioCalm','peaceful contemplative meditation'],['studioDance','joyful rhythmic folk dance']])$(id).onclick=()=>{if(conMode==='live'){$('conMessage').value=prompt;conSend()}else{$('prompt').value=prompt;refresh()}};
$('studioCue').onclick=()=>{if(conMode==='live'){$('conMessage').value=$('prompt').value;conSend()}};
$('studioNew').onclick=()=>{if(conMode==='idle')$('random').click();else studioNavigate('conduct','conMessage')};
$('studioGuide').onclick=()=>studioNavigate('shape','styleA');
const studioObserver=new MutationObserver(records=>{if(studioDeck.state().workspace==='council'&&records.some(x=>x.attributeName==='hidden')){if(!$('ccResults').hidden)studioDeck.rebuild('ccSummary');else if(!$('ccBody').hidden)studioDeck.rebuild('ccPlayA');else studioDeck.rebuild('ccStart')}});
for(const id of ['ccBody','ccResults','ccSetup'])studioObserver.observe($(id),{attributes:true,attributeFilter:['hidden']});
window.atlas.studio=Object.freeze({state:()=>studioDeck.state(),show:studioNavigate});
studioTransport();setInterval(studioTransport,180);
