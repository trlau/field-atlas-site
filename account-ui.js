'use strict';
// Explicit connection and merge previews. Nothing uploads merely by signing in.
(() => {
 const cloud=window.AtlasCloud,workspace=window.AtlasWorkspace;if(!cloud||!workspace)return;
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const button=make('button',cloud.configured()?'Account':'This device');button.type='button';document.querySelector('header nav')?.append(button);
 const dialog=make('dialog');dialog.setAttribute('aria-label','Your account and device storage');
 const toolbar=make('div');toolbar.className='detail-toolbar';toolbar.append(make('span','YOUR COLLECTION'));const close=make('button','Close');close.type='button';close.onclick=()=>dialog.close();toolbar.append(close);dialog.append(toolbar);
 const body=make('div');body.className='dialog-content';dialog.append(body);document.body.append(dialog);
 let connected=false,busy=false,remote=new Map(),message='';
 const key=(table,id)=>table+'\n'+id,recordTables=['collections','personal_places','collection_places','journal_entries','research_jobs'];
 function notice(text){message=text;const target=body.querySelector('[role=status]');if(target)target.textContent=text;}
 function control(text,handler){const b=make('button',text);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;try{await handler();}catch(error){notice(error.message);}finally{busy=false;b.disabled=false;}};return b;}
 function status(){const el=make('p',message);el.setAttribute('role','status');body.append(el);return el;}
 function backup(){document.getElementById('export')?.click();}
 function render(){
  body.replaceChildren();body.append(make('h2','Your collection, on your devices.'));
  if(!cloud.configured()){body.append(make('p','Account sync is not connected yet. Your notes stay on this device. Export a backup to keep a copy.'));body.append(control('Open backup',()=>{dialog.close();document.getElementById('backup-open')?.click();}));return;}
  const user=cloud.user();
  if(!user){
   body.append(make('p','Sign in with an email code. Signing in does not upload or replace your local notes.'));
   const form=make('form'),label=make('label','Email'),email=make('input');email.type='email';email.required=true;email.autocomplete='email';label.append(email);form.append(label);
   const send=make('button','Send sign-in code');send.type='submit';form.append(send);body.append(form);
   form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;send.disabled=true;try{await cloud.signIn(email.value);notice('Check your email for a sign-in code.');}catch(error){notice(error.message);}finally{busy=false;send.disabled=false;}};
   const codeLabel=make('label','Email code'),code=make('input');code.inputMode='numeric';code.autocomplete='one-time-code';code.maxLength=10;codeLabel.append(code);body.append(codeLabel,control('Sign in',async()=>{await cloud.verify(email.value,code.value);connected=false;remote.clear();message='Signed in. Choose a transfer preview before connecting this device.';render();}));
  } else {
   body.append(make('p','Signed in as '+user.email),make('p',connected?'Changes on this device are syncing for this session. Other-device changes still require a preview.':'This device is not connected yet. Review local and account records before transferring anything.'));
   body.append(control('Preview account and device records',preview),control('Export device records before transfer',backup),control('Sign out',async()=>{connected=false;remote.clear();try{await cloud.signOut();}finally{render();}}));
  }
  status();
 }
 async function preview(){
  connected=false;const owner=cloud.user()?.id;remote.clear();
  for(const table of recordTables){const rows=await cloud.select(table);if(cloud.user()?.id!==owner)throw Error('The signed-in account changed.');for(const row of rows)remote.set(key(table,row.id),{table,...row});}
  const local=workspace.records().filter(row=>recordTables.includes(row.table)),localMap=new Map(local.map(row=>[key(row.table,row.id),row]));
  render();const section=make('section');section.append(make('h3','Review the transfer'),make('p','Account records can replace matching device records only when selected below. Choose which version to keep for each difference. Stale changes are rejected so another device’s newer edit is preserved. Export a backup first.'));
  const choices=[],deviceChoices=[];for(const row of remote.values()){
   const existing=localMap.get(key(row.table,row.id));if(existing&&JSON.stringify(existing.data)===JSON.stringify(row.data))continue;
   const label=make('label'),check=make('input');check.type='checkbox';label.append(check,document.createTextNode('Use account '+row.table.replaceAll('_',' ')+' · '+(row.data.name||row.data.title||row.id)+(existing?' — replaces this device’s matching record':' — adds to this device')));section.append(label);choices.push({check,row});if(existing){const localLabel=make('label'),localCheck=make('input');localCheck.type='checkbox';localLabel.append(localCheck,document.createTextNode('Use this device’s version instead: '+(existing.data.name||existing.id)));localCheck.onchange=()=>{if(localCheck.checked)check.checked=false;};check.onchange=()=>{if(check.checked)localCheck.checked=false;};section.append(localLabel);deviceChoices.push({check:localCheck,row:existing,revision:row.revision});}
  }
  const missing=local.filter(row=>!remote.has(key(row.table,row.id))),different=local.filter(row=>remote.has(key(row.table,row.id))&&JSON.stringify(row.data)!==JSON.stringify(remote.get(key(row.table,row.id)).data));
  section.append(make('p',missing.length+' device records are missing from the account. '+different.length+' matching records differ. Unselected differences will stay unsynced.'));
  const uploadLabel=make('label'),upload=make('input');upload.type='checkbox';uploadLabel.append(upload,document.createTextNode('Upload the '+missing.length+' missing device records to this account'));section.append(uploadLabel);
  section.append(control('Apply selected transfers and connect this session',async()=>{
   if(cloud.user()?.id!==owner)throw Error('The signed-in account changed. Review the transfer again.');
   for(const {check,row} of choices)if(check.checked)workspace.applyRemote(row.table,row);
   for(const {check,row,revision}of deviceChoices)if(check.checked){const saved=await cloud.upsert(row.table,{id:row.id,data:row.data,revision});remote.set(key(row.table,row.id),{table:row.table,...saved});}
   if(upload.checked)for(const row of missing){const saved=await cloud.upsert(row.table,{id:row.id,data:row.data,revision:0});remote.set(key(row.table,row.id),{table:row.table,...saved});}
   // Only identical records and records explicitly transferred are eligible for
   // later writes. A differing, unselected record is never silently overwritten.
   const current=workspace.records();for(const row of current){const other=remote.get(key(row.table,row.id));if(other&&JSON.stringify(row.data)===JSON.stringify(other.data))other.connected=true;}
   connected=true;workspace.activateAccount?.(owner);message='Selected transfers complete. New changes sync during this session; unresolved differences are kept separate.';render();
  }));body.insertBefore(section,body.querySelector('[role=status]'));
 }
 // Serialize writes so two rapid edits use the revision returned by the first.
 let pending=Promise.resolve();workspace.subscribe(change=>{
  if(!connected||!cloud.user()||!recordTables.includes(change.table))return;
  const owner=cloud.user().id,record={...change};pending=pending.then(async()=>{
   if(!connected||cloud.user()?.id!==owner)return;
   const previous=remote.get(key(record.table,record.id));
   if(previous&&!previous.connected){notice('A device/account difference needs a transfer preview before this record can sync.');return;}
   try{const saved=await cloud.upsert(record.table,{id:record.id,data:record.data,revision:previous?.revision || 0});remote.set(key(record.table,record.id),{table:record.table,...saved,connected:true});notice('Saved to your account.');}
   catch(error){connected=false;notice(error.code==='conflict'?'A record changed on another device. Your local edit is kept; preview the account before reconnecting.':'Your local edit is kept. '+error.message);}
  });
 });
 cloud.subscribe(()=>{connected=false;remote.clear();if(dialog.open)render();});button.onclick=()=>{render();dialog.showModal();};
})();
