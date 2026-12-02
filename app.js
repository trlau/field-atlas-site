'use strict';
const el = id => document.getElementById(id);
const node = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
const journalKey = 'osaka-field-atlas-v1'; // Retain the original journal and its origin.
const customKey = 'field-atlas-personal-places-v1';
const statuses = ['', 'Want to go', 'Visited'];
const norm = s => String(s || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
let entries = Object.create(null), customPlaces = [], storageHealthy = true, recoveryExported = false, mapView, lastSelection, region = '', currentPlace, scope = {}, currentRoute, galleryIndex = 0, galleryPhotos = [];
function warning(message) { el('storage-warning').hidden = false; el('storage-warning').textContent = message; }
function validEntries(value) {
 if (!isObject(value) || Object.keys(value).length > 5000) throw Error('Invalid journal entries.');
 const clean = Object.create(null);
 for (const [name, entry] of Object.entries(value)) {
  if (!name || name.length > 300 || !isObject(entry) || !statuses.includes(entry.status || '') || (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > 100000))) throw Error('Invalid visit status or note.');
  clean[name] = { status: entry.status || '', note: entry.note || '' };
  if (typeof entry.date === 'string') clean[name].date = entry.date; // Keep previously saved dates, without requiring one in the UI.
 }
 return clean;
}
function validCustom(value) {
 if (!Array.isArray(value) || value.length > 500) throw Error('Invalid personal places.');
 return value.map(p => {
  if (!isObject(p) || ['name','country','prefecture'].some(k => typeof p[k] !== 'string' || !p[k].trim() || p[k].length > 160)) throw Error('A personal place needs a name, country and region.');
  return {name:p.name.trim(),country:p.country.trim(),prefecture:p.prefecture.trim(),town:String(p.town || '').slice(0,100),category:String(p.category || 'Personal pin').slice(0,80),personal:true};
 });
}
try { entries = validEntries(JSON.parse(localStorage.getItem(journalKey) || '{}')); customPlaces = validCustom(JSON.parse(localStorage.getItem(customKey) || '[]')); }
catch { storageHealthy = false; warning('Your saved journal could not be read. It has been left untouched. Use Backup to export the original storage before importing a valid backup.'); }
function saveJournal() {
 if (!storageHealthy) return false;
 try { localStorage.setItem(journalKey, JSON.stringify(entries)); return true; } catch { return false; }
}
function sourceLink(title, url, cls) {
 const a = node('a', title, cls); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a;
}
const Model = window.AtlasModel;
const publicPlaces = [...window.PLACES, ...(window.EXTRA_PLACES || []), ...(window.MAPS_IMPORTED || [])].map(p => ({country:'Japan',prefecture:'Osaka',...p,...(p.mapsImported ? {} : window.GUIDES?.[p.name] || {})}));
let places = [];
function refreshPlaces() {
 places = [...publicPlaces, ...customPlaces].map(Model.decorate);
 el('total-places').textContent = places.length;
 el('total-regions').textContent = new Set(places.map(p => p.country + '/' + p.region)).size;
}
refreshPlaces();
const entryKey = p => p.mapsImported ? p.id : p.name;
const getEntry = p => entries[entryKey(p)] || {};
function options(select, values, label) { select.replaceChildren(new Option(label,'')); [...new Set(values)].filter(Boolean).sort().forEach(x => select.add(new Option(x,x))); }
function updateFilterOptions() {
 const parent={...scope}; delete parent.town; delete parent.q; delete parent.status;
 options(el('area'),places.filter(p=>Model.matches(p,parent)).map(p=>p.town),'All towns / areas');
 options(el('category'),places.filter(p=>Model.matches(p,{country:scope.country,region:scope.region,town:scope.town})).map(p=>p.category),'All types');
 el('area').value=scope.town || ''; el('category').value=scope.category || '';
}
function routeLink(label, target, cls) {
 const a=node('a',label,cls); a.href=target;
 a.onclick=e=>{if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;e.preventDefault();navigate(target);};return a;
}
function breadcrumbs(container, selection) {
 container.replaceChildren();
 for(const [i,crumb] of Model.crumbs(selection).entries()) {
  if(i){const divider=node('span','/','crumb-divider');divider.setAttribute('aria-hidden','true');container.append(divider);}
  const a=routeLink(crumb.label,Model.browseHash(crumb.scope));
  if(crumb.level)a.title=crumb.level;
  container.append(a);
 }
}
function renderRegions() {
 breadcrumbs(el('browse-crumbs'),scope);
 document.body.classList.toggle('has-scope',Model.levels.some(k=>scope[k]) || !!scope.q || !!scope.status);
 const tabs=el('region-tabs'); tabs.replaceChildren();
 for(const country of ['',...new Set(places.map(p=>p.country))]) {
  const a=routeLink(country || 'Everywhere',Model.browseHash(country?{country}:{}));
  a.className='region-tab';a.setAttribute('aria-current',scope.country===country || (!scope.country&&!country)?'page':'false');
  a.append(node('small',String(places.filter(p=>!country||p.country===country).length)));tabs.append(a);
 }
 const selected=filteredPlaces();
 const label=scope.status==='My field notes'?'My journal':scope.q?'Search results':scope.category ? scope.category+' in '+(scope.town || scope.region || scope.country || 'your collection') : scope.town || scope.region || scope.country || 'Your atlas';
 const r=(!scope.country||scope.country==='Japan')&&!scope.town&&!scope.category&&!scope.status&&!scope.q?window.REGIONS?.[scope.region || (!scope.country?'all':'')]:null;
 const story=el('region-story');story.replaceChildren();const heading=node('div');
 heading.append(node('span',scope.category?'BROWSE BY INTEREST':scope.town?'TOWN / AREA':scope.region?'REGION':scope.country?'COUNTRY':'EXPLORE','over'),node('h2',label));
 heading.append(node('span',selected.length+' saved '+(selected.length===1?'place':'places'),'collection-count'));
 const copy=node('div');
 if(r?.paragraphs)for(const text of r.paragraphs)copy.append(node('p',text));
 else copy.append(node('p',scope.status?'Your saved visits and field notes. Browse a place to keep reading or add to your journal.':scope.town?'Explore the places in this town or area. Choose an interest below, or open a guide for its history, photographs and practical details.':scope.country?'Choose a region, browse by interest, or search all your saved places in '+scope.country+'.':'Build your collection, then explore its places by country, region and town.'));
 if(r?.sources?.length){const details=node('details');details.append(node('summary','Sources & further reading'));r.sources.forEach(x=>details.append(sourceLink(x.title+' ↗',x.url,'source-link')));copy.append(details);}
 story.append(heading,copy);
 const directory=el('section-directory');directory.replaceChildren();
 const {level,groups}=Model.childGroups(selected,scope);
 if(groups.length){
  const section=node('section',undefined,'directory-section');
  section.append(node('h3',({country:'Countries',region:'Regions',town:'Towns & areas',category:'Explore by interest'})[level]));
  const grid=node('div',undefined,'directory-grid');
  for(const group of groups){const a=routeLink(undefined,Model.browseHash(group.scope),'directory-card');a.append(node('small',Model.titles[level]),node('strong',group.label==='Unconfirmed'?'Location to confirm':group.label),node('span',group.places.length+' '+(group.places.length===1?'place':'places')+' →'));grid.append(a);}
  section.append(grid);directory.append(section);
 }
 if(level!=='category'&&!scope.category&&selected.length){
  const section=node('section',undefined,'directory-section');section.append(node('h3','Browse by interest'));const interests=node('div',undefined,'interest-links');
  for(const category of [...new Set(selected.map(p=>p.category))].sort()) {const a=routeLink(category,Model.browseHash({...scope,category}));a.append(node('small',String(selected.filter(p=>p.category===category).length)));interests.append(a);}
  section.append(interests);directory.append(section);
 }
 el('atlas').querySelector('h2').textContent=scope.category?scope.category:scope.town?'Places in '+scope.town:scope.region?'Places in '+scope.region:'Saved places';
}
function plainHistory(p) { return Array.isArray(p.history) ? p.history : [p.history].filter(Boolean); }
function filteredPlaces() {
 const q=norm((scope.q || '').trim()),state=scope.status || '';
 return places.filter(p => {
  const s = getEntry(p); const matchesStatus = !state || (state==='With notes' ? s.note?.trim() : state==='My field notes' ? s.note?.trim() || s.status : s.status===state);
  const haystack = [p.name,p.jp,p.town,p.area,p.region,p.country,p.category,p.knownFor,...plainHistory(p),p.culture,...(p.notice || []),...Object.values(p.access || {}),Model.transport(p).summary,...(Model.transport(p).routes || []).flatMap(r=>[r.station,r.line,r.walk])].join(' ');
  return Model.matches(p,scope) && (!q || norm(haystack).includes(q)) && matchesStatus;
 });
}
function render() {
 const visible=filteredPlaces();
 el('count').textContent = visible.length + ' OF ' + places.length + ' PLACES';
 el('journal-count').textContent = places.filter(p=>getEntry(p).status || getEntry(p).note?.trim()).length;
 const rows = el('rows'); rows.replaceChildren();
 visible.forEach(p => {
  const b = node('button',undefined,'row'); b.type='button'; const meta=node('span',undefined,'row-meta'); meta.append(node('span',[p.region,p.town || p.area,p.category].filter((x,i,a)=>x && a.indexOf(x)===i).join(' / ')),node('span',getEntry(p).status || '↗'));
  b.append(meta,node('strong',p.name),node('span',(p.mapsImported ? p.address : '') || p.knownFor || (p.personal ? getEntry(p).note || 'Your personal pin.' : plainHistory(p)[0] || ''),'row-deck'));
  const transport=Model.transport(p); if(transport.routes?.length)b.append(node('span',transport.summary || transport.routes.map(r=>r.station).join(' / '),'row-station'));
  b.onclick=()=>openPlace(p); rows.append(b);
 });
 if (!visible.length) rows.append(node('p','No matching places. Try another word or reset the filters.','empty'));
 const mapped = visible.filter(p=>p.region==='Osaka' && Number.isFinite(p.lat) && Number.isFinite(p.lon));
 const selection = mapped.map(p=>p.name).join('|') + '/' + region;
 if (selection !== lastSelection) {
  mapView?.destroy?.(); mapView = null;
  if (mapped.length && (!region || region==='Osaka')) mapView=window.renderAtlas(el('map'),mapped,openPlace);
  else {
   el('map').replaceChildren(); const box=node('div',undefined,'region-placeholder'); box.append(node('span','REGIONAL FIELD GUIDE','over'),node('h3',region || 'Explore the index'),node('p',visible.length ? 'Read the place guides in the index. A regional schematic has not been drawn for this selection.' : 'No places match these filters.'));
   box.append(node('p','Use each place’s Google Maps directions for actual navigation.')); el('map').append(box);
  }
  lastSelection=selection;
 }
 el('map-note').textContent = mapped.length && (!region || region==='Osaka') ? `${mapped.length} places shown on the Osaka schematic. Additional saved pins without reviewed coordinates remain in the index. Pins and geography are approximate.` : 'The index includes the whole collection. Regional diagrams are added when their geography has been reviewed.';
}
function section(title,id,kicker) { const s=node('section'); s.id=id; if(kicker)s.append(node('span',kicker,'section-kicker')); s.append(node('h3',title)); return s; }
function fact(label, text, detail) { const f=node('div',undefined,'fact'); f.append(node('small',label),node('p',text)); if(detail)f.append(node('span',detail)); return f; }
function directions(p) { if(p.mapsImported)return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.lat+','+p.lon); return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent([p.jp || p.name,p.town,p.region,p.country].filter(Boolean).join(' ')); }
function photoCredit(photo) {
 const caption=node('div',undefined,'photo-attribution');
 caption.append(sourceLink(photo.author,photo.page),document.createTextNode(' · '),sourceLink(photo.license,photo.licenseUrl),document.createTextNode(' · Resized for this guide.'));
 return caption;
}
function placeGallery(p) {
 const photos=Model.photos(p); if(!photos.length)return null;
 const gallery=node('section',undefined,'place-gallery');gallery.setAttribute('aria-label','Photographs of '+p.name);
 const header=node('div',undefined,'gallery-header');header.append(node('span',photos.length===1?'A LOOK AT THE PLACE':'EXPLORE THE PLACE','over'));
 const buttons=node('div',undefined,'gallery-controls'),previous=node('button','←'),next=node('button','→');
 previous.type=next.type='button';previous.setAttribute('aria-label','Scroll photographs left');next.setAttribute('aria-label','Scroll photographs right');
 previous.disabled=true;next.disabled=photos.length<2;buttons.append(previous,next);header.append(buttons);gallery.append(header);
 const strip=node('div',undefined,'photo-strip');strip.tabIndex=0;strip.setAttribute('aria-label','Place photographs; swipe or use the arrow buttons');
 photos.forEach((photo,index)=>{
  const card=node('figure',undefined,'photo-card'),button=node('button',undefined,'photo-open');button.type='button';button.setAttribute('aria-label','View photograph '+(index+1)+' of '+photos.length+': '+(photo.caption || photo.alt || p.name));
  const img=node('img');img.src=photo.src;img.alt=photo.alt || photo.caption || p.name;img.loading=index===0?'eager':'lazy';img.decoding='async';button.append(img);button.onclick=()=>openPhotoViewer(p,photos,index);card.append(button);
  const cap=node('figcaption');cap.append(node('span',photo.caption || photo.alt || p.name),photoCredit(photo));card.append(cap);strip.append(card);
 });
 const sync=()=>{previous.disabled=strip.scrollLeft<4;next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-4;};
 previous.onclick=()=>strip.scrollBy({left:-strip.clientWidth*.85,behavior:'smooth'});next.onclick=()=>strip.scrollBy({left:strip.clientWidth*.85,behavior:'smooth'});
 strip.addEventListener('scroll',sync,{passive:true});strip.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();strip.scrollBy({left:strip.clientWidth*.85*(e.key==='ArrowRight'?1:-1),behavior:'smooth'});}});
 gallery.append(strip);gallery.append(node('p',photos.length>1?'Swipe for different views. Tap a photograph to see it in full.':'Tap the photograph to see it in full.','gallery-hint'));
 return gallery;
}
function openPhotoViewer(p,photos,index) {
 galleryPhotos=photos;galleryIndex=index;el('photo-title').textContent=p.name;renderPhotoViewer();el('photo-viewer').showModal();
}
function renderPhotoViewer() {
 const photo=galleryPhotos[galleryIndex],img=el('photo-large');img.src=photo.src;img.alt=photo.alt || photo.caption || currentPlace?.name || 'Place photograph';
 el('photo-position').textContent=(galleryIndex+1)+' / '+galleryPhotos.length;
 el('photo-credit').replaceChildren(node('p',photo.caption || photo.alt || ''),photoCredit(photo));
 el('photo-prev').disabled=el('photo-next').disabled=galleryPhotos.length<2;
}
el('photo-close').onclick=()=>el('photo-viewer').close();
el('photo-prev').onclick=()=>{galleryIndex=(galleryIndex+galleryPhotos.length-1)%galleryPhotos.length;renderPhotoViewer();};
el('photo-next').onclick=()=>{galleryIndex=(galleryIndex+1)%galleryPhotos.length;renderPhotoViewer();};
el('photo-viewer').addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();el(e.key==='ArrowRight'?'photo-next':'photo-prev').click();}});
function openPlace(p, updateHash=true) {
 if(updateHash){navigate(Model.placeHash(p,Model.browseHash(scope)));return;}
 currentPlace=p; el('detail').querySelector('.close').textContent='← '+(scope.town || scope.region || scope.country || 'Back'); const article=el('article'),d=el('detail'); article.replaceChildren();
 const words=[...plainHistory(p),p.culture,...(p.notice || [])].join(' ').split(/\s+/).length;
 const trail=node('nav',undefined,'breadcrumbs place-breadcrumbs');trail.setAttribute('aria-label','Place location');
 breadcrumbs(trail,{country:p.country,region:p.region,...(p.town?{town:p.town}:{}),category:p.category});article.append(trail);
 article.append(node('div',Math.max(1,Math.ceil(words/200))+' MIN READ','meta'));
 const title=node('h2',p.name); title.id='place-title'; article.append(title); if(p.jp){const jp=node('div',p.jp,'japanese'); jp.lang='ja';article.append(jp);}
 article.append(node('p',p.knownFor || (p.personal?'A place from your own collection.':'A saved place awaiting a fuller guide.'),'known-for'));
 const statusBox=node('div',undefined,'status-controls'); statusBox.setAttribute('aria-label','Visit status');
 for(const value of statuses) { const b=node('button',value || 'Unmarked'); b.type='button'; b.setAttribute('aria-pressed',String((getEntry(p).status || '')===value)); b.onclick=()=>{ entries[entryKey(p)]={...getEntry(p),status:value}; const ok=saveJournal(); statusBox.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button===b))); const msg=article.querySelector('.save-notice');if(msg)msg.textContent=ok?'Saved on this browser.':'Could not save. Export a backup before leaving this page.'; render(); };statusBox.append(b); }
 article.append(statusBox);
 const gallery=placeGallery(p); if(gallery)article.insertBefore(gallery,article.querySelector('.known-for'));
 const nav=node('nav',undefined,'page-nav');nav.setAttribute('aria-label','In this guide');
 for(const [label,id] of [['Before you go','visit-info'],['History','place-history'],['Things to notice','place-notice'],['My note','place-journal']]){const a=node('a',label);a.href='#'+id;a.onclick=e=>{e.preventDefault();article.querySelector('#'+id)?.scrollIntoView({block:'start'});};nav.append(a);}article.append(nav);
 const visit=section('Before you go','visit-info','READ HERE / NAVIGATE IN MAPS'); const facts=node('div',undefined,'quick-facts');const access=p.access || {}, visitor=p.visitor || {};
 const transport=Model.transport(p);
 const transportSection=section('Getting there','place-transport','RAIL / METRO & THE LAST LEG');
 if(transport.warning)transportSection.append(node('div',transport.warning,'notice-box'));
 const routes=node('div',undefined,'transport-routes');
 for(const route of transport.routes || []) {
  const card=node('div',undefined,'transport-route');
  card.append(node('h4',route.station),fact('Train / metro',route.line || 'Line not verified.'),fact('From this station',route.walk || 'Walking time has not been verified.'));
  if(route.note)card.append(node('p',route.note,'route-note'));routes.append(card);
 }
 if(!(transport.routes || []).length)routes.append(node('p','Rail access has not been verified for this saved pin.'));
 transportSection.append(routes);
 if(transport.note){const connection=node('div',undefined,'connection-note');connection.append(node('small','Connections & approach'),node('p',transport.note));transportSection.append(connection);}
 transportSection.append(sourceLink('Directions in Google Maps ↗',directions(p),'primary'));
 visit.append(transportSection);
 facts.append(fact('Hours & access',visitor.hours || (p.personal?'Personal pin — no visitor schedule recorded.':'Opening hours have not been verified in this guide.')),fact('Admission',visitor.admission || 'A current admission price has not been verified.'),fact('Visit context',p.visitContext || p.tip || 'Read the source notes below before making a special trip.'));
 if(p.address)facts.prepend(fact('Address',p.address));visit.append(facts);if(visitor.closures){const notices=Array.isArray(visitor.closures)?visitor.closures:[visitor.closures];notices.filter(Boolean).forEach(t=>visit.append(node('div',t,'notice-box')));}

 visit.append(node('p',p.checkedAt?'Sources reviewed '+p.checkedAt+'. This is a researched snapshot, not a live opening-hours feed.':'Research incomplete. Unverified details are left explicit rather than filled in from guesswork.','snapshot'));article.append(visit);
 const history=section('History & setting','place-history','WHAT HAPPENED HERE');
 for(const paragraph of plainHistory(p))history.append(node('p',paragraph));if(!plainHistory(p).length)history.append(node('p',p.personal?'You added this place. Its history has not been researched yet.':'This saved pin is kept in the collection, but its detailed history is still being researched.'));article.append(history);
 if(p.culture){const context=section('People & everyday life','place-culture','THE HUMAN CONTEXT');context.append(node('p',p.culture));article.append(context);}
 const notice=section('Things worth noticing','place-notice','LOOK A LITTLE CLOSER');const ul=node('ul');const items=p.notice?.length?p.notice:[p.look].filter(Boolean); items.forEach(item=>ul.append(node('li',item)));if(items.length)notice.append(ul);else notice.append(node('p','No researched observation notes yet. Add what you notice to your personal journal.'));notice.append(node('p','These are editorial prompts grounded in the place guide, not a summary of visitor reviews.','notice'));article.append(notice);
 const inset=window.landmarkInset?.(p);if(inset)article.append(inset);
 const journal=section('Your field note','place-journal');journal.classList.add('journal-section');journal.append(node('p','Keep what you noticed, a question to look up, or a reason to return. No visit date required.'));
 const label=node('label','Personal note'),note=node('textarea');note.rows=4;note.value=getEntry(p).note || '';note.maxLength=100000;label.append(note);journal.append(label);
 const info=node('div','Saved on this browser. Use Backup to keep a copy.','notice save-notice');info.setAttribute('role','status');journal.append(info);
 note.oninput=()=>{entries[entryKey(p)]={...getEntry(p),note:note.value};info.textContent=saveJournal()?'Saved on this browser. Use Backup to keep a copy.':'Could not save. Copy your note or export a backup before leaving.';};article.append(journal);
 const related=places.filter(q=>q.name!==p.name && q.country===p.country && q.region===p.region && (p.town?q.town===p.town:q.area===p.area)).slice(0,3);
 if(related.length){const next=section('Keep exploring this area','place-related');const grid=node('div',undefined,'related');related.forEach(q=>{const b=node('button',q.name);b.type='button';b.append(node('small',q.category));b.onclick=()=>openPlace(q);grid.append(b);});next.append(grid);article.append(next);}
 const sourceSection=section('Sources & further reading','place-sources');sourceSection.classList.add('guide-sources');const sources=[...(p.sources || (p.source?[{title:'Original destination source',url:p.source}]:[])),...(transport.sources || [])].filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i);
 sources.filter(s=>/^https:\/\//.test(s.url)).forEach(s=>sourceSection.append(sourceLink(s.title+' ↗',s.url,'source-link')));
 sourceSection.append(node('p',sources.length?'Read the essential information above. These links are for checking the source or learning more.':'This is a personal pin, not a sourced destination guide.','notice'));article.append(sourceSection);
 if(!d.open)d.showModal();d.scrollTop=0;
}
function navigate(hash,{replace=false,scroll=true}={}) {
 const route=Model.parse(hash);
 const state={atlas:true,kind:route.kind,from:route.from};
 if(replace)history.replaceState(state,'',hash);else if(location.hash!==hash)history.pushState(state,'',hash);
 applyRoute(scroll);
}
function leavePlace() {
 if(history.state?.atlas && history.state.kind==='place' && history.state.from===currentRoute?.from)history.back();
 else navigate(currentRoute?.from || '#browse',{replace:true});
}
function applyRoute(scroll=false) {
 currentRoute=Model.parse(location.hash);
 scope=currentRoute.kind==='place'?Model.parse(currentRoute.from).scope:currentRoute.scope;
 scope=scope || {};region=scope.region || '';
 el('search').value=scope.q || '';el('state').value=scope.status || '';
 updateFilterOptions();renderRegions();render();
 if(currentRoute.kind==='place') {
  const p=places.find(p=>currentRoute.id?p.id===currentRoute.id:p.name===currentRoute.name);
  if(p)openPlace(p,false);else {navigate(currentRoute.from || '#browse',{replace:true});warning('That place is not in this collection.');}
 } else {
  if(el('photo-viewer').open)el('photo-viewer').close();if(el('detail').open)el('detail').close();currentPlace=null;
  if(scroll)el('regions').scrollIntoView({block:'start'});
 }
}
el('detail').querySelector('.close').onclick=leavePlace;
el('detail').addEventListener('cancel',e=>{e.preventDefault();leavePlace();});
window.addEventListener('popstate',()=>applyRoute());
window.addEventListener('hashchange',()=>applyRoute());
for(const id of ['search','area','category','state'])el(id).addEventListener(id==='search'?'input':'change',()=>{
 const next={...scope,q:el('search').value,status:el('state').value,town:el('area').value,category:el('category').value};
 navigate(Model.browseHash(next),{replace:id==='search',scroll:false});
});
el('clear-filters').onclick=()=>navigate(Model.browseHash({country:scope.country,region:scope.region,town:scope.town}));
el('journal').onclick=()=>navigate(Model.browseHash({status:'My field notes'}));
for(const a of document.querySelectorAll('header a')){a.href='#browse';a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate('#browse');};}
document.querySelector('.skip').onclick=e=>{e.preventDefault();el('atlas').scrollIntoView();el('search').focus({preventScroll:true});};
el('backup-open').onclick=()=>el('backup').showModal();el('backup').querySelector('.close').onclick=()=>el('backup').close();
function downloadJson(value,filename){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
el('export').onclick=()=>{if(!storageHealthy){let raw={};try{raw={journal:localStorage.getItem(journalKey),personalPlaces:localStorage.getItem(customKey)};}catch{}downloadJson({format:'field-atlas-storage-recovery',raw},'field-atlas-storage-recovery.json');recoveryExported=true;el('backup-message').textContent='Original storage exported for recovery. This file has not been changed.';return;}downloadJson({format:'field-atlas',version:2,exportedAt:new Date().toISOString(),entries,personalPlaces:customPlaces},'field-atlas-journal.json');el('backup-message').textContent='Backup exported. Keep it somewhere you can find it.';};
el('import').onchange=async()=>{const file=el('import').files[0];if(!file)return;try{
 if(!storageHealthy && !recoveryExported)throw Error('Existing storage is unreadable. Export its recovery copy before importing a valid backup.');
 if(file.size>2*1024*1024)throw Error('This file is too large. Choose a Field Atlas backup under 2 MB.');
 const parsed=JSON.parse(await file.text());if(parsed.format!=='field-atlas'||parsed.version!==2)throw Error('Choose a Field Atlas journal backup.');
 const incoming=validEntries(parsed.entries),incomingPlaces=validCustom(parsed.personalPlaces || []),nextEntries=Object.assign(Object.create(null),entries,incoming),nextPlaces=[...customPlaces];
 for(const p of incomingPlaces)if(!publicPlaces.some(q=>q.name===p.name)&&!nextPlaces.some(q=>q.name===p.name))nextPlaces.push(p);
 const oldJournal=localStorage.getItem(journalKey),oldPlaces=localStorage.getItem(customKey);
 try{localStorage.setItem(journalKey,JSON.stringify(nextEntries));localStorage.setItem(customKey,JSON.stringify(nextPlaces));}catch(e){try{if(oldJournal===null)localStorage.removeItem(journalKey);else localStorage.setItem(journalKey,oldJournal);if(oldPlaces===null)localStorage.removeItem(customKey);else localStorage.setItem(customKey,oldPlaces);}catch{}throw e;}
 entries=nextEntries;customPlaces=nextPlaces;storageHealthy=true;el('storage-warning').hidden=true;refreshPlaces();applyRoute();el('backup-message').textContent='Imported '+Object.keys(incoming).length+' journal entries. Your other notes have been kept.';
 }catch(e){el('backup-message').textContent='Import failed: '+e.message;}finally{el('import').value='';}};
el('add-place').onclick=()=>el('new-place').showModal();el('new-place').querySelector('.close').onclick=()=>el('new-place').close();
el('place-form').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{if(!storageHealthy)throw Error('Your saved storage needs recovery first.');const p=validCustom([data])[0];if(places.some(q=>norm(q.name)===norm(p.name)))throw Error('This name is already in your atlas. Open its existing guide to add a note.');const next=[...customPlaces,p];localStorage.setItem(customKey,JSON.stringify(next));customPlaces=next;entries[entryKey(p)]={status:'Want to go',note:data.note || ''};if(!saveJournal())warning('The place was saved, but its journal could not be written. Export a backup before leaving.');refreshPlaces();el('new-place').close();e.target.reset();navigate(Model.browseHash({country:p.country,region:p.prefecture}));openPlace(places.find(q=>q.name===p.name));}catch(error){el('add-message').textContent=error.message;}};
applyRoute();

// Import health is read from the public workflow; offline editions use the dated snapshot.
function syncStatus() {
 const target=el('maps-sync-status'),info=window.MAPS_SYNC;if(!target||!info)return;
 const date=info.lastChangedAt?new Date(info.lastChangedAt).toLocaleDateString():'not yet';
 const fallback='Google Maps imports · Latest additions: '+date+'.';target.textContent=fallback;
 if(!/^https?:$/.test(location.protocol)||['localhost','127.0.0.1'].includes(location.hostname))return;
 fetch('https://api.github.com/repos/trlau/field-atlas-site/actions/workflows/sync-maps.yml/runs?per_page=5',{headers:{Accept:'application/vnd.github+json'}})
 .then(r=>{if(!r.ok)throw Error('Status unavailable');return r.json();}).then(data=>{
  const run=data.workflow_runs?.find(r=>r.status==='completed');if(!run)return;
  const age=Date.now()-new Date(run.updated_at).getTime();
  target.textContent=run.conclusion==='success'&&age<3*3600000?fallback+' Last check succeeded.':fallback+' Import check delayed; saved places are preserved.';
 }).catch(()=>{target.textContent=fallback+' Live check status unavailable.';});
}
syncStatus();
