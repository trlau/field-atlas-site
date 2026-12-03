'use strict';
window.AtlasPlaces = (() => {
 const text=(v,max=500)=>typeof v==='string'?v.slice(0,max).trim():'';
 const https=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch{return '';}};
 function id(p){return p.id || 'personal_'+Array.from([p.name,p.country,p.prefecture,p.town].join('|').normalize('NFKC')).reduce((a,c)=>Math.imul(a^c.codePointAt(0),16777619)>>>0,2166136261).toString(16);}
 function clean(p){
  if(!p||['name','country','prefecture'].some(k=>typeof p[k]!=='string'||!p[k].trim()||p[k].length>160))throw Error('Enter a place name, country and region.');
  const r={id:id(p),name:text(p.name,160),country:text(p.country,160),prefecture:text(p.prefecture,160),town:text(p.town,100),category:text(p.category,80)||'Personal pin',personal:true};
  if(!/^[\w-]{1,100}$/.test(r.id))throw Error('Invalid place identity.');
  for(const k of ['address','knownFor','overviewAttribution','guide','wikiPageId'])if(p[k])r[k]=text(String(p[k]),k==='knownFor'?1000:500);
  for(const k of ['mapsUrl','wikipediaUrl'])if(https(p[k]))r[k]=https(p[k]);
  if(typeof p.lat==='number'&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&typeof p.lon==='number'&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180){r.lat=p.lat;r.lon=p.lon;}
  if(Array.isArray(p.history))r.history=p.history.slice(0,12).map(x=>text(x,6000)).filter(Boolean);
  if(Array.isArray(p.photos))r.photos=p.photos.slice(0,5).filter(x=>https(x.src)&&https(x.page)&&https(x.licenseUrl)&&typeof x.author==='string'&&/^(CC BY(?:-SA)? [1-4]\.0|CC0(?: 1\.0)?|Public domain)$/i.test(x.license||'')).map(x=>({src:https(x.src),page:https(x.page),licenseUrl:https(x.licenseUrl),author:text(x.author,300),license:text(x.license,80),alt:text(x.alt,300),caption:text(x.caption,500)}));
  if(Array.isArray(p.sources))r.sources=p.sources.slice(0,15).filter(x=>https(x.url)).map(x=>({title:text(x.title,200)||'Source',url:https(x.url)}));
  return r;
 }
 function maps(p){return https(p.mapsUrl)||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([p.name,p.town,p.prefecture,p.country].filter(Boolean).join(' '));}
 async function wiki(params){const response=await fetch('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',format:'json',origin:'*',...params}),{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Background search is unavailable. You can still save the place manually.');const data=await response.json();if(data.error)throw Error('Background search is unavailable.');return data.query || {};}
 async function search(query){const data=await wiki({list:'search',srsearch:query,srlimit:'6',srnamespace:'0'});return(data.search || []).map(p=>({id:String(p.pageid),title:p.title}));}
 async function resolve(pageId,location){const data=await wiki({pageids:pageId,prop:'extracts|coordinates|info|pageprops',exintro:'1',explaintext:'1',exchars:'2800',inprop:'url'});const p=data.pages?.[pageId];if(!p||p.missing!==undefined||p.pageprops?.disambiguation!==undefined)throw Error('Choose a specific place rather than a disambiguation page.');const c=p.coordinates?.[0],url=https(p.fullurl);if(!url)throw Error('The source did not return a valid article.');return clean({id:'wiki_'+p.pageid,name:p.title,...location,category:'Personal pin',lat:c?.lat,lon:c?.lon,history:p.extract?[p.extract]:[],guide:'source-overview',knownFor:'Background from Wikipedia; practical visitor details still need checking.',wikipediaUrl:url,wikiPageId:String(p.pageid),sources:[{title:p.title+' — Wikipedia contributors',url}],overviewAttribution:'Excerpt from Wikipedia contributors, '+p.title+'. CC BY-SA 4.0. Retrieved '+new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Tokyo'})+'.'});}
 return {clean,id,maps,search,resolve,https};
})();
