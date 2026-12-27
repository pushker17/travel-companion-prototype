// Offline PR-009C backup recovery. Node.js 20+; no dependencies/network.
import { webcrypto } from 'node:crypto';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';

const AAD='Travel Companion encrypted backup v1', ITERATIONS=600000;
function decode(value,max,exact){
 if(typeof value!=='string'||value.length>Math.ceil(max/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/.test(value)))throw Error('Invalid backup encoding');
 const bytes=Buffer.from(value,'base64');
 if(bytes.length>max||(exact!=null&&bytes.length!==exact)||bytes.toString('base64')!==value)throw Error('Invalid backup encoding');
 return bytes;
}
export async function decryptBackup(envelope,passphrase){
 if(envelope?.format!=='travel-companion.encrypted-backup'||envelope.version!==1||
    envelope.kdf?.name!=='PBKDF2'||envelope.kdf.hash!=='SHA-256'||envelope.kdf.iterations!==ITERATIONS||
    envelope.cipher?.name!=='AES-GCM'||envelope.cipher.tagLength!==128||
    typeof passphrase!=='string'||passphrase.length<12||passphrase.length>200)throw Error('Unsupported backup or passphrase');
 const salt=decode(envelope.kdf.salt,16,16), iv=decode(envelope.cipher.iv,12,12), ciphertext=decode(envelope.ciphertext,6000016);
 if(ciphertext.length<17)throw Error('Invalid backup');
 const encoder=new TextEncoder(), material=await webcrypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
 const key=await webcrypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['decrypt']);
 const decrypted=await webcrypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(AAD),tagLength:128},key,ciphertext);
 const text=new TextDecoder('utf-8',{fatal:true}).decode(decrypted);
 if(text.length>2000000)throw Error('Backup too large');
 const data=JSON.parse(text);
 if(!data||typeof data!=='object'||Array.isArray(data)||data.schemaVersion!==1)throw Error('Invalid travel record format');
 return data;
}
async function main(){
 if(process.argv.length!==4||!process.stdin.isTTY)throw Error('Usage: node tools/decrypt-backup.mjs encrypted.json decrypted.json (interactive terminal required)');
 const [, ,input,output]=process.argv;
 if((await stat(input)).size>8500000)throw Error('Backup too large');
 const envelope=JSON.parse(await readFile(input,'utf8'));
 const muted=new Writable({write(chunk,encoding,callback){callback();}});
 const rl=createInterface({input:process.stdin,output:muted,terminal:true});
 let passphrase;
 try{process.stderr.write('Enter backup passphrase (hidden): ');passphrase=await rl.question('');}
 finally{rl.close();process.stderr.write('\n');}
 const data=await decryptBackup(envelope,passphrase);
 passphrase=undefined;
 await writeFile(output,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('Decrypted backup written. This file is plaintext; store it privately or delete it when no longer needed.');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(()=>{console.error('Recovery failed: check the passphrase, backup format, file paths, and whether the output file already exists. No existing output file was overwritten.');process.exitCode=1;});
