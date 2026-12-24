// Runs database.rules.json in the real Firebase database emulator (needs Java).
// npx firebase-tools setup:emulators:database && node tests/rules.test.mjs database.rules.json
import {spawn} from 'child_process'; import fs from 'fs'; import os from 'os'; import assert from 'assert';
const jar=os.homedir()+'/.cache/firebase/emulators/firebase-database-emulator-v4.11.2.jar', P=9311, NS='t', B=`http://127.0.0.1:${P}`;
const env={...process.env}; delete env.JAVA_TOOL_OPTIONS;
const p=spawn('java',['-jar',jar,'--host','127.0.0.1','--port',String(P)],{env,stdio:'ignore'});
const up=async()=>{for(let i=0;i<60;i++){try{await fetch(B+'/.json?ns='+NS);return}catch{await new Promise(r=>setTimeout(r,250))}}throw Error('emulator did not start')};
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const tok=(email,verified=true)=>b({alg:'none',typ:'JWT'})+'.'+b({iss:'https://securetoken.google.com/t',aud:'t',auth_time:1,user_id:email,sub:email,iat:1,exp:4e9,email,email_verified:verified,firebase:{identities:{},sign_in_provider:'google.com'}})+'.';
const call=(path,t,opt={})=>fetch(`${B}/${path}.json?ns=${NS}${t&&t!=='owner'?'&auth='+t:''}`,{...opt,headers:t==='owner'?{authorization:'Bearer owner'}:{}}).then(r=>r.status);
const put=(path,t,v)=>call(path,t,{method:'PUT',body:JSON.stringify(v)});
let bad=0; const t=async(n,got,want)=>{const g=await got;const ok=g===want;bad+=!ok;console.log(ok?'ok  ':'FAIL',n,g)};
try{ await up();
 const set=r=>fetch(`${B}/.settings/rules.json?ns=${NS}`,{method:'PUT',body:r,headers:{authorization:'Bearer owner'}}).then(async r=>{assert.equal(r.status,200,await r.text())});
 await set('{"rules":{".read":true,".write":true}}'); await put('familyData','owner',{settings:{goalKcal:1},items:[1]}); await put('familyHistory/2026-01-01','owner',{a:1}); await put('dogs','owner',{a:1});
 console.log('-- open rules (how it behaves today for reads)'); await t('stranger reads',call('familyData'),200); await t('stranger writes',put('familyData/x',null,1),200);
 await set(fs.readFileSync(process.argv[2],'utf8')); console.log('-- new rules');
 const fam=tok('first@example.com'), fam2=tok('Second@Example.com'), bad1=tok('x@evil.test'), unv=tok('first@example.com',false), near=tok('first@exampleXcom');
 for(const s of['familyData','familyHistory','familyData_catalogBackup','familyData_catalogBackupHistory','dogs','']) await t('stranger reads /'+s,call(s),401);
 await t('stranger writes',put('familyData/items',null,[2]),401); await t('other Google account reads',call('familyData',bad1),401); await t('other Google account writes',put('familyData',bad1,{a:1}),401);
 await t('unverified email reads',call('familyData',unv),401); await t('look-alike domain reads',call('familyData',near),401);
 await t('family reads',call('familyData',fam),200); await t('family reads (capitals)',call('familyData',fam2),200); await t('family writes everything',put('familyData',fam,{settings:{goalKcal:2},items:[1]}),200);
 await t('family writes items (HomeHub)',put('familyData/items',fam,[1,2]),200); await t('family empties items',put('familyData/items',fam,[]),200); await t('family saves history',put('familyHistory/2026-01-02',fam,{a:1}),200);
 await t('family saves backup',put('familyData_catalogBackup',fam,{a:1}),200); await t('family saves backup history',put('familyData_catalogBackupHistory',fam,[{a:1}]),200);
 await t('family cannot wipe a whole section',call('familyData',fam,{method:'DELETE'}),401); await t('family reads old unused data',call('dogs',fam),401);
}catch(e){bad++;console.log('ERR',e.message)} finally{p.kill()} process.exit(bad?1:0);
