/* PR-010 | Optional account workspace. No guest records are sent automatically.
   Account changes are staged in memory until the explicit Save to account action.
   Existing app functions remain the source of itinerary, guides, feedback and memory logic. */
const tcAccount=(()=>{
 const client=createTravelAccountClient(typeof TC_ACCOUNT_CONFIG==='undefined'?{}:TC_ACCOUNT_CONFIG);
 let identity=null,revision=0,hasData=false,dirty=false,editSerial=0,busy=false,challenge='',lastSend=0,notice='',lastSaved=null,conflict=false;
 const active=()=>identity!==null;
 const usable=()=>active()&&!demoMode&&!temporaryMode;
 const enabled=()=>client.configured&&globalThis.isSecureContext!==false;
 const origin=()=>active()?'account':'guest';
 const canCopyLocal=()=>usable()&&!dirty&&!hasData&&!conflict&&!busy&&localTripAvailable()==='present';
 function resetEntry(){if(!active()&&!busy){challenge='';notice='';}}
 const msg=(text)=>{notice=text;update();};
 function update(){
  const label=document.getElementById('accountBannerStatus');if(label)label.textContent=dirty?'Unsaved account changes · '+(notice||'save before leaving'):notice||'All staged records saved';
  const desc=document.getElementById('accountStatus');if(desc)desc.textContent=notice|| (active()?(dirty?'There are changes waiting to be saved.':'No unsaved changes.'):'');
  const ids=['accountSaveBanner','accountSaveButton','accountReloadButton','accountCopyButton','accountDeleteButton','accountLogoutButton','accountSendButton','accountVerifyButton','accountChangeEmailButton'];
  for(const id of ids){const el=document.getElementById(id);if(el){el.disabled=busy||(id==='accountSaveBanner'||id==='accountSaveButton'?(!usable()||!dirty||conflict):id==='accountCopyButton'?(!usable()||hasData||dirty||conflict):id==='accountDeleteButton'?(!usable()||conflict):id==='accountReloadButton'||id==='accountLogoutButton'?!usable():false);}}
 }
 function render(){if(current==='account')go('account',false,true,true);else update();}
 function errorText(error){
  switch(error?.kind){
   case 'conflict':return 'A newer account version exists. Nothing was overwritten. Download a backup of your staged changes, then reload the saved account version.';
   case 'network':case 'invalid_response':return 'The connection or response failed. Your changes remain in this tab. Check the account version before retrying; the operation may have reached the server.';
   case 'rate_limited':return 'Too many requests. Please wait before requesting another code or retrying.';
   case 'unauthorized':return 'The session is no longer authorised. Back up any unsaved records, then sign out and sign in again.';
   case 'invalid_data':return 'This record is not valid for account storage. Nothing was overwritten.';
   default:return 'The request could not be completed. Check the email code or backend configuration and try again.';
  }
 }
 function normalize(data){
  if(data===null)return blankState();
  const parsed=parseTravelData(JSON.stringify(data)),base=blankState();
  return {...base,...parsed,trip:{...base.trip,...(parsed.trip||{})}};
 }
 function accountUi(consent){const device=readUi();return {...UI_DEFAULTS,mode:device.mode,theme:device.theme,text:device.text,density:device.density,motion:device.motion,sections:Object.create(null),focusedDays:Object.create(null),welcomeDone:true,tourStep:0,tourStatus:'new',personalisationConsent:consent};}
 function clearTransient(){
  closeBackup();closeHelpCenter();closeUiSettings();resetJourneySession();tourActive=false;tourIndex=0;privacyNotice='';consentUnsaved=false;uiStorageFailed=false;
  // Reset any reference held from sample/temporary mode; normal switching requires exit first.
  demoMode=false;temporaryMode=false;realSession=null;temporarySession=null;
 }
 function adopt(row,nextState){
  clearTransient();state=nextState;storageReadFailed=false;hadSavedData=row.data!==null;
  ui=accountUi(row.history_consent===true);revision=row.revision;hasData=row.data!==null;lastSaved=row.updated_at;dirty=false;editSerial=0;conflict=false;
 }
 function stage(){
  if(!usable())return false;
  try{const raw=JSON.stringify(state);parseTravelData(raw);if(Object.hasOwn(state,'priorities')||new TextEncoder().encode(raw).length>2000000)throw Error('Account size limit');}
  catch{alert('The account record exceeds the supported format or size. Your change was not staged.');return false;}
  dirty=true;editSerial++;notice='Save to account to keep these changes.';update();return true;
 }
 function consentChanged(){if(usable()){dirty=true;editSerial++;msg('Personalisation changed in this tab. Save to account to update your saved preference.');}}
 function banner(){
  if(!active())return '';
  if(demoMode||temporaryMode)return '<div class="account-banner" role="status"><div><b>Account paused</b><small>Practice or temporary records are not uploaded. Exit this mode to return to your account.</small></div></div>';
  return '<div class="account-banner" role="status"><div><b>♙ My account</b><small id="accountBannerStatus">'+esc(dirty?'Unsaved account changes · '+(notice||'save before leaving'):notice||'All staged records saved')+'</small></div><div class="account-banner-actions"><button class="btn primary" id="accountSaveBanner" data-action="accountSave" '+(!dirty||busy||conflict?'disabled':'')+'>Save to account</button><button class="btn" data-action="go" data-arg="account">Manage</button></div></div>';
 }
 function page(){
  const isolated=demoMode||temporaryMode;
  const top='<section class="panel privacy-panel account-panel"><div class="row"><h2>'+(entryPending?'Sign in / Create account':'My account')+'</h2><span class="tag">'+(active()?'Signed in':'Guest mode')+'</span></div>'+(entryPending?'<button class="btn entry-back" data-action="entryBack" '+(busy?'disabled':'')+'>← Back to welcome</button>':'');
  if(isolated)return top+'<section class="privacy-card"><h3>Account access paused</h3><p>Exit your sample or temporary session to manage your real travel records.</p></section></section>';
  if(!enabled())return top+'<section class="privacy-card"><h3>Cloud accounts are not connected yet</h3><p>Your existing trip planner, Explore, assistant, feedback and travel preferences still work locally. The owner needs to configure the secure backend before email sign-in becomes available.</p><button class="btn primary" data-action="'+(entryPending?'entryGuest':'go')+'" data-arg="'+(entryPending?'':'privacy')+'">'+(entryPending?'Continue as guest':'Back to guest privacy settings')+'</button></section></section>';
  const status='<p id="accountStatus" role="status" class="callout">'+esc(notice|| (active()?(dirty?'There are changes waiting to be saved.':'No unsaved changes.'):'Sign in only on a device you trust.'))+'</p>';
  if(!active()){
   const auth=challenge?'<form data-submit="accountVerify" novalidate><p>Enter the one-time code sent to <b>'+esc(challenge)+'</b>. Never share the code.</p><label for="accountCode">Email verification code</label><input id="accountCode" class="field" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required placeholder="Enter code"><div class="row"><button class="btn primary" id="accountVerifyButton" type="submit" '+(busy?'disabled':'')+'>Verify and sign in</button><button type="button" class="btn" id="accountChangeEmailButton" data-action="accountChangeEmail" '+(busy?'disabled':'')+'>Change email / resend</button></div></form>':'<form data-submit="accountSend" novalidate><label for="accountEmail">Email address</label><input type="email" id="accountEmail" class="field" autocomplete="email" maxlength="254" required placeholder="you@example.com"><button class="btn primary" id="accountSendButton" type="submit" '+(busy?'disabled':'')+'>Send sign-in code</button></form>';
   return top+status+'<section class="privacy-card"><h3>Sign in with your email</h3><p>'+(client.allowNewAccounts?'Sign in or create an account with a one-time email code.':'This is an invited-user pilot. Ask the owner to enable your email address.')+'</p>'+auth+'</section><section class="privacy-card"><h3>Prefer not to sign in?</h3><p>The original device-local guest mode remains available. Existing trip records will not be uploaded or merged automatically.</p><button class="btn" data-action="'+(entryPending?'entryGuest':'go')+'" data-arg="'+(entryPending?'':'home')+'">'+(entryPending?'Continue as guest':'Back to guest Home')+'</button>'+(!entryPending?'<button class="text-control" data-action="entryWelcome">Return to welcome</button>':'')+'</section></section>';
  }
  return top+status+'<section class="privacy-card"><h3>Your private workspace</h3><p>Signed in as <b>'+esc(identity.email||'verified email')+'</b></p><p>Account records are separate from guest records. Forms add changes to this session; use <b>Save to account</b> to write them to your private cloud workspace. Reloading or signing out without saving discards staged changes.</p><p class="muted">'+(lastSaved?'Last confirmed cloud write: '+esc(new Date(lastSaved).toLocaleString()):'No saved cloud workspace yet.')+'</p><div class="row"><button class="btn primary" id="accountSaveButton" data-action="accountSave" '+(!dirty||busy||conflict?'disabled':'')+'>Save to account</button><button class="btn" id="accountReloadButton" data-action="accountReload" '+(busy?'disabled':'')+'>Reload saved account</button></div></section><section class="privacy-card"><h3>Bring your existing local trip</h3><p>Copy your local records into an empty account only. This is a deliberate copy, not a merge; the original browser records stay untouched. My Priorities stays on this device and is excluded from copying. History personalisation remains off for the imported records until you opt in.</p><button class="btn" id="accountCopyButton" data-action="accountCopy" '+(hasData||dirty||busy||conflict?'disabled':'')+'>Copy local records into account</button><p class="muted">'+(hasData?'Your account contains a saved workspace; copying is disabled to protect it.':'Use Save to account after reviewing copied records.')+'</p></section><section class="privacy-card"><h3>Privacy and backup</h3><p>Manage history consent, individual record categories, and protected downloads. Backup includes the currently staged account records. Family sharing and automatic cross-device synchronisation are not enabled.</p><button class="btn" data-action="go" data-arg="privacy">Privacy &amp; Security</button></section><section class="privacy-card privacy-danger"><h3>Delete saved account travel records</h3><p>Remove this account’s entire active travel workspace after confirmation. Your sign-in identity, device-local guest records, provider backups and backups you downloaded are separate. This is not account closure.</p><label for="accountEraseConfirm">Type DELETE ACCOUNT DATA</label><input class="field" id="accountEraseConfirm" placeholder="DELETE ACCOUNT DATA" autocomplete="off"><button id="accountDeleteButton" class="btn danger" data-action="accountDelete" '+(busy||conflict?'disabled':'')+'>Delete account travel data</button><p class="muted">To close your sign-in identity, contact the application owner.</p></section><section class="privacy-card"><h3>Finish your session</h3><p>Sign out clears the account from this tab and returns to the welcome page. Guest records remain untouched and are opened only if you choose them. Tokens are not stored in this browser.</p><button id="accountLogoutButton" class="btn" data-action="accountLogout" '+(busy?'disabled':'')+'>Sign out</button></section></section>';
 }
 async function send(){
  if(!enabled()||active()||busy||demoMode||temporaryMode||current!=='account')return;
  const email=String(document.getElementById('accountEmail')?.value||'').trim().toLowerCase();
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){msg('Enter a valid email address.');return;}
  if(Date.now()-lastSend<60000){msg('Please wait at least one minute before sending another code.');return;}
  lastSend=Date.now();busy=true;msg('Requesting your email code…');
  try{await client.sendCode(email);challenge=email;notice='If this email is eligible, a one-time code will arrive. Check your inbox or spam folder.';}
  catch(e){notice=e?.kind==='rate_limited'?errorText(e):'If this email is eligible, a code may arrive. Check your inbox, or ask the owner to verify account setup.';challenge=email;}
  finally{busy=false;render();}
 }
 async function verify(){
  if(!enabled()||active()||busy||!challenge||current!=='account'||demoMode||temporaryMode)return;
  const code=String(document.getElementById('accountCode')?.value||'').trim();
  if(!/^\d{6,10}$/.test(code)){msg('Enter the numeric code from your email.');return;}
  busy=true;let signedIn=false;msg('Verifying the code and opening your workspace…');
  if(document.getElementById('accountCode'))document.getElementById('accountCode').value='';
  try{
   const user=await client.verifyCode(challenge,code),row=await client.readWorkspace(),next=normalize(row.data);
   if(current!=='account'||demoMode||temporaryMode){await client.signOut();notice='Sign-in cancelled because you left the account screen.';return;}
   adopt(row,next);identity=user;challenge='';notice='Signed in. No device-local records were uploaded.';signedIn=true;
  }catch(e){await client.signOut();notice=errorText(e);}
  finally{busy=false;if(signedIn)enterSignedInHome();else render();}
 }
 function changeEmail(){if(!busy&&!active()){challenge='';notice='Enter the email address. Wait at least one minute between code requests.';render();}}
 async function save(){
  if(!usable()||busy||!dirty||conflict)return;
  const snapshot=clone(state),consent=ui.personalisationConsent===true,serial=editSerial;
  try{const raw=JSON.stringify(snapshot);parseTravelData(raw);if(Object.hasOwn(snapshot,'priorities')||new TextEncoder().encode(raw).length>2000000)throw Error();}
  catch{msg('The staged record is too large or invalid. Download a backup or remove unnecessary records.');return;}
  busy=true;msg('Saving this version to your account…');
  try{const row=await client.writeWorkspace(revision,snapshot,consent);revision=row.revision;lastSaved=row.updated_at;hasData=true;dirty=editSerial!==serial;notice=dirty?'Saved the earlier version. Newer changes still need saving.':'Saved to your account.';}
  catch(e){if(e?.kind==='conflict'||e?.kind==='network'||e?.kind==='invalid_response')conflict=true;notice=errorText(e);}
  finally{busy=false;render();}
 }
 async function reload(){
  if(!usable()||busy||current!=='account')return;
  if(dirty&&!confirm('Discard all staged account changes and load the last cloud version? Download a backup first if you need these changes.'))return;
  busy=true;msg('Loading account records…');
  try{const row=await client.readWorkspace(),next=normalize(row.data);if(current!=='account'||!usable()){notice='Reload cancelled because you left the account screen.';return;}adopt(row,next);notice='Loaded the saved account version.';}
  catch(e){notice=errorText(e);}
  finally{busy=false;render();}
 }
 function copy(){
  if(!usable()||busy||dirty||hasData||conflict||current!=='account')return;
  let source;
  try{const raw=localStorage.getItem(STORAGE_KEY);if(!raw){msg('There are no saved device-local travel records to copy.');return;}source=normalize(parseTravelData(raw));delete source.priorities;if(new TextEncoder().encode(JSON.stringify(source)).length>2000000)throw Error();}
  catch{msg('Local records could not be safely read or exceed the account limit. Nothing was uploaded.');return;}
  if(!confirm('Copy your existing device-local travel records into this empty account? Local records remain unchanged. My Priorities is excluded. The copy is only staged until you choose Save to account.'))return;
  state=source;ui.personalisationConsent=false;resetJourneySession();dirty=true;editSerial++;notice='Local records copied into this session; review them and choose Save to account.';render();
 }
 async function erase(){
  if(!usable()||busy||conflict||current!=='account')return;
  if(document.getElementById('accountEraseConfirm')?.value!=='DELETE ACCOUNT DATA'){msg('Type DELETE ACCOUNT DATA exactly to confirm. Nothing was deleted.');return;}
  if(!confirm('Permanently remove the saved account travel workspace and discard staged changes? Your sign-in and local guest data are not deleted.'))return;
  busy=true;msg('Deleting account travel data…');
  try{const row=await client.writeWorkspace(revision,null,false);adopt({revision:row.revision,data:null,history_consent:false,updated_at:row.updated_at},blankState());notice='Account travel data removed from the active workspace. Guest records and existing backups are unchanged.';}
  catch(e){if(e?.kind==='conflict'||e?.kind==='network'||e?.kind==='invalid_response')conflict=true;notice=errorText(e);}
  finally{busy=false;render();}
 }
 async function logout(){
  if(!usable()||busy||current!=='account')return;
  if(dirty&&!confirm('Sign out and discard staged account changes? Download a backup first or choose Save to account.'))return;
  busy=true;msg('Signing out…');
  const revoked=await client.signOut();
  identity=null;revision=0;hasData=false;dirty=false;editSerial=0;conflict=false;challenge='';lastSaved=null;
  clearTransient();busy=false;
  notice=revoked?'Signed out. Choose how you would like to continue.':'Account cleared from this tab. Remote session revocation could not be confirmed; the provider token may remain valid until expiry.';
  returnToLanding(notice);
 }
 const handlers=Object.freeze({accountSave:save,accountReload:reload,accountCopy:copy,accountDelete:erase,accountLogout:logout,accountChangeEmail:changeEmail});
 function dispatch(name){if(!Object.hasOwn(handlers,name))return false;void handlers[name]();return true;}
 return Object.freeze({active,usable,enabled,origin,canCopyLocal,resetEntry,stage,consentChanged,banner,page,dispatch,send,verify,update,dirty:()=>active()&&dirty,busy:()=>busy});
})();
