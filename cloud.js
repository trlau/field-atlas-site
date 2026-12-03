'use strict';
// Small GoTrue/PostgREST adapter. No background upload or snapshot replacement.
// Cloud configuration is intentionally disabled until a real project is ready.
window.AtlasCloud = (() => {
 const config=window.ATLAS_CLOUD_CONFIG || {}, tables=new Set(['profiles','collections','collection_places','journal_entries','personal_places','research_jobs']);
 function safeKey(key){if(typeof key!=='string'||key.length<20||key.startsWith('sb_secret_'))return false;if(key.startsWith('sb_publishable_'))return true;try{return JSON.parse(atob(key.split('.')[1])).role==='anon';}catch{return false;}}
 const listeners=new Set(), storageKey='field-atlas-auth-v1:'+String(config.url || 'unconfigured');
 let session=null, refreshing=null;
 function configured(){return safeKey(config.publishableKey) && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url || '') && typeof config.publishableKey==='string' && config.publishableKey.length>20 && !config.publishableKey.startsWith('sb_secret_');}
 function notify(){for(const fn of listeners)try{fn(user());}catch{}}
 function user(){return session?.user ? {id:session.user.id,email:session.user.email || ''}:null;}
 function persist(next){
  const previousUser=session?.user?.id || null;
  // Auth is separate from notes; logout never removes local journals/backups.
  if(next){session={access_token:next.access_token,refresh_token:next.refresh_token,expires_at:next.expires_at || Math.floor(Date.now()/1000)+(next.expires_in || 3600),user:next.user};}
  else session=null;
  try{if(session)sessionStorage.setItem(storageKey,JSON.stringify(session));else sessionStorage.removeItem(storageKey);}catch{}
  if(previousUser!==(session?.user?.id || null))notify();
 }
 try{const s=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(s?.access_token&&s?.refresh_token&&s?.user?.id)session=s;}catch{}
 async function request(path,options={},token){
  if(!configured())throw Error('Account storage is not configured yet. Your local collection is available.');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
   const r=await fetch(config.url+path,{...options,signal:controller.signal,headers:{apikey:config.publishableKey,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',...options.headers}});
   let data=null;try{data=await r.json();}catch{}
   if(!r.ok){const error=Error(data?.code==='40001'?'This record changed on another device. Reload it before saving.':data?.msg || data?.message || data?.error_description || 'The account service could not complete this request.');error.code=data?.code || String(r.status);throw error;}
   return data;
  }finally{clearTimeout(timer);}
 }
 async function token(){
  if(!session)throw Error('Sign in before using account storage.');
  if(session.expires_at>Date.now()/1000+60)return session.access_token;
  if(!refreshing){
   const old=session;
   refreshing=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:old.refresh_token})}).then(s=>{if(session===old)persist(s);return s.access_token;}).catch(error=>{if(session===old&&['400','401','403','refresh_token_not_found','refresh_token_already_used'].includes(error.code))persist(null);throw error;}).finally(()=>{refreshing=null;});
  }
  return refreshing;
 }
 function validEmail(email){if(typeof email!=='string'||email.length>254||!/^\S+@\S+\.\S+$/.test(email))throw Error('Enter a valid email address.');return email.trim();}
 async function signIn(email){return request('/auth/v1/otp',{method:'POST',body:JSON.stringify({email:validEmail(email),create_user:true})});}
 async function verify(email,code){if(!/^\d{6,10}$/.test(String(code)))throw Error('Enter the code from your sign-in email.');const s=await request('/auth/v1/verify',{method:'POST',body:JSON.stringify({email:validEmail(email),token:String(code),type:'email'})});if(!s?.access_token||!s?.user?.id)throw Error('The service did not return a valid session.');persist(s);return user();}
 async function signOut(){let failure;try{if(session)await request('/auth/v1/logout?scope=local',{method:'POST'},await token());}catch(error){failure=error;}finally{persist(null);}if(failure)throw Error('Signed out on this device. The service could not confirm remote session revocation.');}
 function tableName(table){if(!tables.has(table))throw Error('Unknown account record type.');return table;}
 async function select(table){tableName(table);const owner=user()?.id,auth=await token(),rows=[];if(user()?.id!==owner)throw Error('The signed-in account changed. Try again.');for(let offset=0;offset<10000;offset+=500){const page=await request('/rest/v1/'+table+'?select=id,data,revision,updated_at&order=id.asc&limit=500&offset='+offset,{},auth);if(user()?.id!==owner)throw Error('The signed-in account changed. Try again.');if(!Array.isArray(page))throw Error('Invalid account response.');rows.push(...page);if(page.length<500)return rows;}throw Error('This collection is too large to sync safely on this device. Export a backup.');}
 async function upsert(table,record){
  tableName(table);
  if(!record||typeof record.id!=='string'||!record.id||record.id.length>300||!record.data||Array.isArray(record.data)||typeof record.data!=='object')throw Error('Invalid account record.');
  const revision=record.revision ?? 0;if(!Number.isSafeInteger(revision)||revision<0)throw Error('Invalid record revision.');
  const owner=user()?.id,auth=await token();if(user()?.id!==owner)throw Error('The signed-in account changed. Try again.');
  try{return await request('/rest/v1/rpc/atlas_write_record',{method:'POST',body:JSON.stringify({table_name:table,record:{id:record.id,data:record.data},expected_revision:revision})},auth);}catch(error){if(error.code==='40001')error.code='conflict';throw error;}
 }
 async function research(input){return request('/functions/v1/research-place',{method:'POST',body:JSON.stringify(input)},await token());}
 function subscribe(callback){listeners.add(callback);return ()=>listeners.delete(callback);}
 return Object.freeze({configured,signIn,verify,signOut,user,select,upsert,research,subscribe});
})();

// Local journals are separated by account after an explicit transfer. The
// original anonymous journal remains available when signed out.
window.ATLAS_STORAGE_OWNER=null;
try { const id=window.AtlasCloud.user()?.id;if(id&&localStorage.getItem('field-atlas-account-ready:'+id)==='1')window.ATLAS_STORAGE_OWNER=id; } catch {}
window.atlasStorageKey=base=>window.ATLAS_STORAGE_OWNER?'field-atlas-account:'+window.ATLAS_STORAGE_OWNER+':'+base:base;
window.AtlasCloud.subscribe(user=>{try{if(window.ATLAS_STORAGE_OWNER&&user?.id!==window.ATLAS_STORAGE_OWNER||!window.ATLAS_STORAGE_OWNER&&user?.id&&localStorage.getItem('field-atlas-account-ready:'+user.id)==='1')location.reload();}catch{}});
