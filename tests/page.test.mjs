// Runs the real page in jsdom against a fake Firebase that enforces the family list.
// npm i --no-save jsdom && node tests/page.test.mjs index.html
import {JSDOM} from 'jsdom'; import fs from 'fs'; import assert from 'assert';
const FAMILY=['first@example.com'];
async function boot(file,{user=null,signInAs=null}={}){
  let html=fs.readFileSync(file,'utf8').replace(/<script src="https:[^>]*><\/script>/g,'');
  const log={reads:0,writes:0,denied:0}; let cb=null,cur=user;
  const auth={get currentUser(){return cur}, onAuthStateChanged(f){cb=f;setTimeout(()=>f(cur),0)}, async signInWithPopup(){cur=signInAs;setTimeout(()=>cb(cur),0)}, async signOut(){cur=null;setTimeout(()=>cb(null),0)}};
  const store={familyData:{settings:{goalKcal:1800},items:[{id:'a',name:'Fry',qty:1,kcalPerUnit:25}],catalog:[],dayKey:'2020-01-01'}};
  const gate=()=>{ if(!cur||!FAMILY.includes(cur.email)){log.denied++;throw Object.assign(new Error('permission_denied'),{code:'PERMISSION_DENIED'})}};
  const ref=p=>({child:k=>ref(p+'/'+k),limitToLast(){return this},on(){},off(){},async once(){gate();log.reads++;return{val:()=>store[p]??null}},async set(v){gate();log.writes++;store[p]=v}});
  const af=()=>auth; af.GoogleAuthProvider=class{};
  const errors=[];
  const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://tracker.test/',pretendToBeVisual:true,beforeParse(w){
    w.firebase={initializeApp(){},database:()=>({ref}),auth:af}; w.crypto.randomUUID??=()=>Math.random().toString(36); w.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:(t,k)=>k==='canvas'?{width:1,height:1}:()=>({addColorStop(){},width:1}),set:()=>true});
    w.addEventListener('error',e=>errors.push(e.message)); w.console.error=()=>{};w.console.warn=()=>{}; }});
  const w=dom.window, tick=()=>new Promise(r=>setTimeout(r,60)); await tick();
  return {w,log,errors,tick,d:w.document,open:()=>w.document.getElementById('appContainer').classList.contains('show'),msg:()=>w.document.getElementById('passcodeError').textContent};
}
const file=process.argv[2]; let bad=0; const t=async(n,f)=>{try{await f();console.log('ok  ',n)}catch(e){bad++;console.log('FAIL',n,'-',e.message.split('\n')[0])}};
await t('page source holds no passcode',async()=>assert(!/PASSCODE\s*=\s*["']\d+/.test(fs.readFileSync(file,'utf8'))));
await t('signed out: stays locked and touches no data',async()=>{const p=await boot(file);p.w.sessionStorage.setItem('unlocked','true');assert(!p.open());assert.equal(p.log.reads+p.log.denied,0);assert.deepEqual(p.errors,[])});
await t('family member signs in and the tracker opens',async()=>{const p=await boot(file,{signInAs:{uid:'1',email:FAMILY[0]}});p.d.getElementById('unlockBtn').click();await p.tick();await p.tick();assert(p.open());assert(p.log.reads>0);assert.deepEqual(p.errors,[])});
await t('returning family member opens without tapping',async()=>{const p=await boot(file,{user:{uid:'1',email:FAMILY[0]}});await p.tick();assert(p.open())});
await t('stranger is turned away with a reason and signed out',async()=>{const p=await boot(file,{signInAs:{uid:'9',email:'x@evil.test'}});p.d.getElementById('unlockBtn').click();await p.tick();await p.tick();assert(!p.open());assert.match(p.msg(),/isn't on the family list/);assert.equal(p.log.writes,0)});
await t('sign out locks the page again',async()=>{const p=await boot(file,{user:{uid:'1',email:FAMILY[0]}});await p.tick();p.d.getElementById('lockBtn').click();await p.tick();assert(!p.open());assert.match(p.d.getElementById('unlockBtn').textContent,/Google/)});
process.exit(bad?1:0);
