'use strict';
// Shared domain and route model. Kept independent of the DOM for the native port.
window.AtlasModel = (() => {
 const levels = ['country', 'region', 'town', 'category'];
 const titles = {country:'Country',region:'Region',town:'Town / area',category:'Type'};
 const categories = {nature:'Nature',history:'History',sacred:'Temples',food:'Food'};
 function decorate(p) {
  const town = (!p.country || p.country==='Japan') && p.prefecture==='Osaka' && p.town === 'Osaka' ? 'Osaka City' : p.town || '';
  return {...p, country:p.country || 'Japan', region:p.prefecture || p.region || 'Unsorted', town,
   category:categories[p.category] || p.category || 'Personal pin',
   area:p.area || town || p.prefecture, guide:p.personal?'personal':p.guide || 'researched'};
 }
 function matches(p, scope={}) { return levels.every(k => !scope[k] || p[k] === scope[k]); }
 function browseHash(scope={}) {
  const query = new URLSearchParams();
  for (const k of [...levels,'q','status','collection','sort']) if (scope[k]) query.set(k,scope[k]);
  return '#browse' + (query.size ? '?' + query.toString() : '');
 }
 function parse(hash) {
  if (hash.startsWith('#place=')) {
   try { return {kind:'place',name:decodeURIComponent(hash.slice(7)),from:'#browse'}; }
   catch { return {kind:'browse',scope:{}}; }
  }
  const [path, query=''] = hash.split('?');
  const params = new URLSearchParams(query);
  if (path === '#place') return {kind:'place',id:params.get('id') || '',name:params.get('name') || '',from:params.get('from')?.startsWith('#browse') ? params.get('from') : '#browse'};
  const scope={}; for (const k of [...levels,'q','status','collection','sort']) if (params.get(k)) scope[k]=params.get(k);
  return {kind:'browse',scope};
 }
 function placeHash(place, from='#browse') { const params=typeof place==='string'?{name:place,from}:{id:place.id || '',name:place.name,from};return '#place?' + new URLSearchParams(params).toString(); }
 function crumbs(scope={}) {
  const result=[{label:'Everywhere',scope:{}}], parent={};
  for (const key of levels) if (scope[key]) { parent[key]=scope[key]; result.push({label:scope[key],level:titles[key],scope:{...parent}}); }
  return result;
 }
 function childGroups(places,scope={}) {
  const level = !scope.country?'country':!scope.region?'region':!scope.town?'town':!scope.category?'category':null;
  if (!level) return {level:null,groups:[]};
  const grouped=new Map();
  for (const p of places.filter(p=>matches(p,scope))) {
   const label=p[level]; if (!label) continue;
   if (!grouped.has(label)) grouped.set(label,[]); grouped.get(label).push(p);
  }
  return {level,groups:[...grouped].sort(([a],[b])=>a.localeCompare(b)).map(([label,items])=>({label,scope:{...scope,[level]:label},places:items}))};
 }
 function photos(p) {
  const candidates=(p.mapsImported||p.personal?null:window.GALLERIES?.[p.name]) || p.photos || (p.photo?.src?[p.photo]:[]);
  return candidates.filter((x,i,a)=>x.src && a.findIndex(y=>y.src===x.src)===i).map(x=>({...x,src:window.ATLAS_ASSETS?.[x.src] || x.src}));
 }
 function transport(p) {
  if(p.transport)return p.transport;
  if (!p.mapsImported&&!p.personal&&window.TRANSPORT?.[p.name]) return window.TRANSPORT[p.name];
  const a=p.access || {};
  return {routes:a.station?[{station:a.station,line:a.line || '',walk:a.walk || ''}]:[],note:a.note || ''};
 }
 return {levels,titles,decorate,matches,browseHash,parse,placeHash,crumbs,childGroups,photos,transport};
})();
