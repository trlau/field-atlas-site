'use strict';
const prepare=document.getElementById('prepare'),progress=document.getElementById('progress'),download=document.getElementById('download');
const scripts=['place-tools.js','cloud-config.js','cloud.js','data.js','guides.js','map.js','insets.js','model.js','maps-sync.js','app.js','workspace.js','account-ui.js'];
function base64(bytes){let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary);}
prepare.onclick=async()=>{
 prepare.disabled=true;download.hidden=true;progress.textContent='Loading guide files…';
 try{
  const response=await fetch('offline-manifest.json');if(!response.ok)throw Error('Could not read the download manifest.');const files=await response.json();
  const loaded=new Map();let cursor=0,done=0;
  await Promise.all(Array.from({length:4},async()=>{while(cursor<files.length){const file=files[cursor++],r=await fetch(file);if(!r.ok)throw Error('Could not download '+file);loaded.set(file,new Uint8Array(await r.arrayBuffer()));progress.textContent='Preparing files: '+(++done)+' / '+files.length;}}));
  const text=name=>new TextDecoder().decode(loaded.get(name));
  let page=text('index.html').replace(/((?:src|href)="[^"]+\.(?:js|css))\?[^"]*/g,'$1');
  page=page.replace('<link rel="stylesheet" href="style.css">','<style>'+text('style.css')+'</style>');
  const assets={};for(const file of files.filter(f=>f.startsWith('photos/')))assets[file]='data:image/jpeg;base64,'+base64(loaded.get(file));
  const endScript='<'+'/script>';
  page=page.replace('<script src="data.js">'+endScript,'<script>window.ATLAS_ASSETS='+JSON.stringify(assets)+';'+endScript+'<script src="data.js">'+endScript);
  for(const script of scripts)page=page.replace('<script src="'+script+'">'+endScript,'<script>'+text(script).replaceAll(endScript,'<\\/script>')+endScript);
  page=page.replace('osaka-hero.webp','data:image/webp;base64,'+base64(loaded.get('osaka-hero.webp')));
  // In the standalone edition, hide the link that prepares another online download.
  page=page.replace('<a href="offline.html">Download offline edition ↓</a>','');
  if(download.href.startsWith('blob:'))URL.revokeObjectURL(download.href);
  const blob=new Blob([page],{type:'text/html'});download.href=URL.createObjectURL(blob);download.hidden=false;
  progress.textContent='Ready. '+(blob.size/1048576).toFixed(1)+' MB. Save the file before going offline.';
 }catch(error){progress.textContent=error.message+' You can try again.';}finally{prepare.disabled=false;}
};
