/* Adaptive page deck. UI-only; no audio, storage or network access. */
function createStudioDeck({main,groups,mode,page,prev,next,bar,footer,initial,lists=[],branches=[],beforeNavigate=()=>{},extraHeight=()=>0,onNavigate=()=>{}}){
 const roots=[...new Set(Object.values(groups).flat())],listSet=new Set(lists),branchSet=new Set(branches),grouped=new WeakSet(),containers=new Set(),allUnits=new Set(),shown=new Set();
 let active=initial,pages=[],current=0,queued=false,packing=false,anchor=null;
 const off=(e,on)=>e.toggleAttribute('data-deck-off',on);
 const text=e=>(e.querySelector?.('label,summary,h2,h3')?.textContent||e.getAttribute?.('aria-label')||e.textContent||'').trim().replace(/\s+/g,' ');
 function pair(parent){
  if(grouped.has(parent))return;grouped.add(parent);
  const children=[...parent.children];for(let i=0;i<children.length-1;i++){const a=children[i],b=children[i+1];if((a.matches('label[for]')&&b.matches('input,select,textarea'))||(a.matches('.sliderlabel')&&b.matches('input[type=range]'))){const w=document.createElement('div');w.className='deck-pair';a.before(w);w.append(a,b);i++}}
 }
 function units(root){
  const result=[],help=[];
  function walk(el){
   if(el.matches('.eyebrow,h2')&&!el.hasAttribute('id')){el.classList.add('deck-decoration');return}
   if(el.closest('[hidden]'))return;
   if(listSet.has(el)){containers.add(el);for(const [i,item] of [...el.children].entries()){allUnits.add(item);result.push({el:item,label:(el.dataset.deckLabel||el.id||'Entry')+' '+(i+1),single:true})}if(!el.children.length){allUnits.add(el);result.push({el,label:el.dataset.deckLabel||'No entries',single:true})}return}
   if(branchSet.has(el)||el.tagName==='DETAILS'){containers.add(el);if(el.tagName==='DETAILS'){el.open=true;const s=el.querySelector(':scope > summary');if(s){s.onclick=e=>e.preventDefault();s.tabIndex=-1}}pair(el);for(const c of el.children)walk(c);return}
   allUnits.add(el);
   const label=el.dataset.deckLabel||text(el).slice(0,42)||el.id||'Controls';
   const item={el,label,single:el.matches('.deck-single')};
   if(el.matches('p:not([id]),small:not([id])')&&!el.matches('[role]'))help.push(item);else result.push(item)
  }
  pair(root);for(const el of root.children)walk(el);return result.concat(help)
 }
 function hideAll(){shown.clear();for(const r of roots)off(r,true);for(const c of containers)if(c.isConnected)off(c,true);for(const u of allUnits)if(u.isConnected)off(u,true)}
 function reveal(root,item){off(root,false);shown.add(root);for(let e=item.el;e&&e!==root;e=e.parentElement){off(e,false);shown.add(e)}}
 function clearShown(){for(const e of shown)off(e,true);shown.clear()}
 function capacity(){return Math.max(70,main.clientHeight-bar.offsetHeight-footer.offsetHeight-extraHeight()-parseFloat(getComputedStyle(main).paddingTop||0)-parseFloat(getComputedStyle(main).paddingBottom||0)-2*parseFloat(getComputedStyle(main).rowGap||0)-2)}
 function visible(item){const e=item.el;return !e.closest('[hidden]')&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0}
 function display(i,focus=false){current=Math.max(0,Math.min(pages.length-1,i));hideAll();const p=pages[current];if(p){off(p.root,false);for(const u of p.units)reveal(p.root,u)}page.value=String(current);footer.classList.toggle('deck-one-page',pages.length<=1);prev.disabled=current===0;next.disabled=current>=pages.length-1;footer.querySelector('[data-page-count]').textContent=(pages.length?current+1:0)+' / '+pages.length;anchor=p?.units[0]?.el||null;if(focus)page.focus({preventScroll:true})}
 function rebuild(target=null){
  if(packing)return;packing=true;const old=anchor,focused=document.activeElement;const oldIndex=current;for(const e of [...allUnits])if(!e.isConnected)allUnits.delete(e);for(const e of [...containers])if(!e.isConnected)containers.delete(e);
  try{
   pages=[];const max=capacity();
   for(const r of groups[active]||[]){const items=units(r);hideAll();let selected=[];const emit=()=>{if(!selected.length)return;pages.push({root:r,units:selected,label:selected[0].label});selected=[];clearShown()};
    for(const item of items){
     if(item.single&&selected.length)emit();
     reveal(r,item);
     if(!visible(item)){off(item.el,true);continue}
     if(selected.length&&r.getBoundingClientRect().height>max+1){off(item.el,true);emit();reveal(r,item)}
     selected.push(item);
     if(item.single)emit();
    }emit();
   }
   if(!pages.length){const r=groups[active]?.[0];if(r)pages=[{root:r,units:[],label:'No available controls'}]}
   page.replaceChildren(...pages.map((p,i)=>new Option((i+1)+' · '+p.label,String(i))));
   const requested=typeof target==='string'?document.getElementById(target):target;
   const match=e=>e?pages.findIndex(p=>p.units.some(u=>u.el===e||u.el.contains(e))):-1;
   const dest=match(requested),f=match(focused),a=match(old);display(dest>=0?dest:f>=0?f:a>=0?a:Math.min(oldIndex,pages.length-1));
   if(f>=0&&focused!==document.body&&focused!==document.activeElement)try{focused.focus({preventScroll:true})}catch{}
  }finally{packing=false}
 }
 function show(key,target=null){if(!Object.hasOwn(groups,key))return;active=key;mode.value=key;beforeNavigate(key);anchor=null;current=0;rebuild(target);onNavigate(key)}
 function request(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;rebuild()})}
 prev.onclick=()=>display(current-1);next.onclick=()=>display(current+1);page.onchange=()=>display(+page.value);mode.onchange=()=>show(mode.value);
 const observer=new MutationObserver(records=>{if(records.some(x=>(groups[active]||[]).some(r=>r.contains(x.target))))request()});
 for(const el of lists)observer.observe(el,{childList:true});
 for(const el of branches)observer.observe(el,{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('resize',request);if(window.visualViewport)window.visualViewport.addEventListener('resize',request);
 show(initial);
 return Object.freeze({show,rebuild,request,state:()=>({workspace:active,page:current+1,count:pages.length,labels:pages.map(p=>p.label),visibleIds:pages[current]?.units.flatMap(u=>[u.el,...u.el.querySelectorAll('[id]')].map(e=>e.id).filter(Boolean))||[],height:capacity(),contentHeight:pages[current]?.root.getBoundingClientRect().height||0})})
}
