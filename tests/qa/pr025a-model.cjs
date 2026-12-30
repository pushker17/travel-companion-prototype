'use strict';
/* TEST-ONLY deterministic two-peer contract. No radio, network, WebView,
   cryptography, persistence, production import or actual identity proof.
   'peer' parameters represent an already authenticated transport principal,
   supplied by the synthetic harness. Never ship this as a security protocol. */
const MAX_TEXT_BYTES=240, MAX_RECORDS=32, MESSAGE_TTL=60_000, SESSION_TTL=600_000;
const sides=['A','B'], other=side=>side==='A'?'B':'A';
const validSide=side=>sides.includes(side);
const idOk=v=>typeof v==='string' && /^[a-zA-Z0-9_-]{1,32}$/.test(v);
const plainKeys=(o,keys)=>!!o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join('|')===keys.slice().sort().join('|');
const validText=v=>typeof v==='string'&&v.trim().length>0&&Buffer.byteLength(v,'utf8')<=MAX_TEXT_BYTES&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(v);
function createLab({session='lab-1',code='123456',clock=()=>0}={}){
 if(!idOk(session)||!/^\d{6}$/.test(code))throw Error('Synthetic session and code required');
 const start=clock(),end=start+SESSION_TTL;
 let phase='pairing',connected=true;
 const consent=new Set(),out={A:new Map(),B:new Map()},received={A:new Map(),B:new Map()};
 const close=()=>{phase='closed';connected=false;consent.clear();for(const s of sides){out[s].clear();received[s].clear()}};
 function active(){if(clock()>=end)close();return phase==='paired'}
 function expire(){if(!active())return;for(const s of sides)for(const r of out[s].values())if(r.status==='pending'&&clock()>=r.until){r.status='expired';r.text=''}}
 function confirm(side,entered){if(clock()>=end)close();if(phase!=='pairing'||!connected||!validSide(side))return false;if(entered!==code){close();return false}consent.add(side);if(consent.size===2)phase='paired';return true}
 function setLink(next){if(!active())return false;connected=next===true;return true}
 function queue(side,id,text){expire();if(!active()||!validSide(side)||!idOk(id)||!validText(text)||out[side].has(id)||out[side].size>=MAX_RECORDS)return false;const now=clock();out[side].set(id,{id,text,until:Math.min(now+MESSAGE_TTL,end),status:'pending'});return true}
 function wire(side,id){expire();if(!active()||!connected||!validSide(side))return null;const r=out[side].get(id);if(!r||r.status!=='pending')return null;return {v:1,type:'text',session,sender:side,id:r.id,text:r.text,until:r.until}}
 function receive(side,peer,pkt){
  expire();if(!active()||!connected||!validSide(side)||peer!==other(side)||!plainKeys(pkt,['v','type','session','sender','id','text','until']))return null;
  if(pkt.v!==1||pkt.type!=='text'||pkt.session!==session||pkt.sender!==peer||!idOk(pkt.id)||!validText(pkt.text)||!Number.isSafeInteger(pkt.until)||pkt.until<=clock()||pkt.until>Math.min(clock()+MESSAGE_TTL,end))return null;
  const map=received[side],seen=map.get(pkt.id);
  if(seen){if(seen.text!==pkt.text||seen.until!==pkt.until)return null}else{if(map.size>=MAX_RECORDS)return null;map.set(pkt.id,{text:pkt.text,until:pkt.until})}
  return {v:1,type:'ack',session,sender:side,id:pkt.id};
 }
 function acknowledge(side,peer,pkt){
  expire();if(!active()||!connected||!validSide(side)||peer!==other(side)||!plainKeys(pkt,['v','type','session','sender','id']))return false;
  if(pkt.v!==1||pkt.type!=='ack'||pkt.session!==session||pkt.sender!==peer||!idOk(pkt.id))return false;
  const r=out[side].get(pkt.id);if(!r||r.status!=='pending')return false;
  r.status='received';r.text='';return true;
 }
 function status(side,id){expire();return validSide(side)?out[side].get(id)?.status??null:null}
 function snapshot(){expire();return {phase,connected,consent:consent.size,outgoingA:out.A.size,outgoingB:out.B.size,inboxA:received.A.size,inboxB:received.B.size}}
 return Object.freeze({confirm,setLink,queue,wire,receive,acknowledge,status,snapshot,close});
}
module.exports={createLab,MAX_TEXT_BYTES,MAX_RECORDS,MESSAGE_TTL,SESSION_TTL};
