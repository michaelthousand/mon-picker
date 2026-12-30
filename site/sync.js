// Keeps teams, builds and games the same on every device, through one GitHub repo of your own. One small file per thing, and one commit per sync.
// base remembers what each file looked like when this device and GitHub last agreed, so it can tell who changed what.
const API='https://api.github.com/repos/',KIND=/^(games|teams|builds)\/[\w.-]{1,120}\.json$|^me\.json$/;
export const stable=x=>Array.isArray(x)?`[${x.map(v=>stable(v===undefined?null:v)).join(',')}]`:x&&typeof x==='object'?`{${Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')}}`:JSON.stringify(x);
// The same fingerprint Git gives a file, so unchanged ones never need downloading
export async function sha(text){const b=new TextEncoder().encode(text),h=new TextEncoder().encode(`blob ${b.length}\0`),a=new Uint8Array(h.length+b.length);a.set(h);a.set(b,h.length);return[...new Uint8Array(await crypto.subtle.digest('SHA-1',a))].map(v=>v.toString(16).padStart(2,'0')).join('')}
// L, R: path -> fingerprint here and on GitHub. B: path -> {l, r} from last time. A change beats a delete, so nothing edited is ever lost.
export function plan(L,R,B){const o={pull:[],push:[],dropHere:[],dropThere:[],clash:[],same:[],gone:[]};for(const p of new Set([...Object.keys(L),...Object.keys(R),...Object.keys(B)])){const l=L[p],r=R[p],b=B[p];
  if(l&&l===r){o.same.push(p);continue}if(!l&&!r){o.gone.push(p);continue}if(!b){(l&&r?o.clash:l?o.push:o.pull).push(p);continue}const lc=l!==b.l,rc=r!==b.r;
  if(lc&&rc)(l&&r?o.clash:l?o.push:o.pull).push(p);else if(lc)(l?o.push:o.dropThere).push(p);else if(rc)(r?o.pull:o.dropHere).push(p)}return o}
// Two edits to the same game are combined: marks and goals from both, and both notes if they differ
export function blend(a,b){const n=(a.notes||'').trim(),m=(b.notes||'').trim(),A=a.team||!b.team?a:b;return{...b,...a,team:A.team||'',none:!!A.none,goals:A.goals||[],my:a.my||b.my||'',marks:{...b.marks,...a.marks},pur:{...b.pur,...a.pur},notes:!n?m:!m||n.includes(m)?n:m.includes(n)?m:`${n}\n\n${m}`,added:Math.min(a.added||1/0,b.added||1/0)}}
const err=(code,msg)=>Object.assign(Error(msg||code),{code});
export function hub({repo,token},fetch_=fetch){const call=async(path,o={})=>{let r;try{r=await fetch_(API+repo+path,{cache:'no-store',...o,headers:{accept:o.raw?'application/vnd.github.raw+json':'application/vnd.github+json',authorization:'Bearer '+token,'x-github-api-version':'2022-11-28',...(o.body?{'content-type':'application/json'}:{})},body:o.body?JSON.stringify(o.body):undefined})}catch{throw err('offline')}
    if(r.ok)return o.raw?r.text():r.status===204?null:r.json();if(r.status===401)throw err('token');if(r.status===429||r.status===403&&r.headers.get('x-ratelimit-remaining')==='0')throw err('busy');throw err(r.status===404?'missing':r.status===403?'denied':r.status===409?'empty':r.status===422?'moved':'github',`GitHub ${r.status}`)};
  let br='';
  return{async open(){const q=await call('');br=q.default_branch||'main';return{private:q.private}},
    async head(){if(!br)await this.open();for(let i=0;i<2;i++)try{return(await call(`/git/ref/heads/${br}`)).object.sha}catch(e){if(i||!['empty','missing'].includes(e.code))throw e;try{await call('/contents/README.md',{method:'PUT',body:{message:'Start',content:btoa('Data for the Mon Picker app. The app writes these files, so leave them as they are.\n')}})}catch(x){throw x.code==='missing'?err('denied'):x}}},
    async list(commit){const c=await call(`/git/commits/${commit}`),t=await call(`/git/trees/${c.tree.sha}?recursive=1`);if(t.truncated)throw err('github','too many files');return{tree:c.tree.sha,files:Object.fromEntries(t.tree.filter(f=>f.type==='blob'&&KIND.test(f.path)).map(f=>[f.path,f.sha]))}},
    async read(files){const out={},Q=[...files];await Promise.all(Array.from({length:6},async()=>{while(Q.length){const[p,s]=Q.shift();out[p]=JSON.parse(await call(`/git/blobs/${s}`,{raw:true}))}}));return out},
    async write(parent,tree,put,drop,message){const E=[...Object.entries(put).map(([path,content])=>({path,mode:'100644',type:'blob',content})),...drop.map(path=>({path,mode:'100644',type:'blob',sha:null}))];let t=tree;
      while(E.length){const part=[];let n=0;while(E.length&&part.length<80&&(!n||n+(E[0].content?.length||0)<3e6)){n+=E[0].content?.length||0;part.push(E.shift())}t=(await call('/git/trees',{method:'POST',body:{base_tree:t,tree:part}})).sha}
      const c=await call('/git/commits',{method:'POST',body:{message,tree:t,parents:[parent]}});await call(`/git/refs/heads/${br}`,{method:'PATCH',body:{sha:c.sha}});return c.sha}}}
// One sync. local(): path -> object. apply(set, drop): save what came from GitHub here. ask(kind, info): the choices only you can make, or null to stop.
export async function sync({H,mem,local,apply,ask,quick}){for(let go=0;go<4;go++){const objs=await local(),txt={},L={};for(const p in objs){txt[p]=stable(objs[p]);L[p]=await sha(txt[p])}const B=mem.base||{};
    const mine=Object.keys(L).some(p=>L[p]!==B[p]?.l)||Object.keys(B).some(p=>!L[p]);if(quick&&!mine)return{same:true};
    const head=await H.head();if(head===mem.head&&!mine)return{same:true};const T=await H.list(head),R=T.files,P=plan(L,R,B),nB={};for(const p in B)if(L[p]||R[p])nB[p]=B[p];P.same.forEach(p=>nB[p]={l:L[p],r:R[p]});
    // A lot vanishing at once is more likely an accident than a choice
    const known=Object.keys(B).length,big=n=>n>=5&&n>=known/3;if(big(P.dropThere.length)){const a=await ask('gone',{n:P.dropThere.length,where:'here'});if(!a)return{stopped:true};if(a==='back')P.pull.push(...P.dropThere.splice(0))}if(big(P.dropHere.length)){const a=await ask('gone',{n:P.dropHere.length,where:'there'});if(!a)return{stopped:true};if(a==='back')P.push.push(...P.dropHere.splice(0))}
    const got=await H.read([...P.pull,...P.clash].map(p=>[p,R[p]])),set={},put={};P.pull.forEach(p=>set[p]=got[p]);P.push.forEach(p=>put[p]=txt[p]);
    for(const p of P.clash){if(p==='me.json'){set[p]={me:[...new Set([...(got[p].me||[]),...(objs[p].me||[])])].sort()};put[p]=1}else if(p.startsWith('games/')){set[p]=blend(objs[p],got[p]);put[p]=1}
      else{const a=await ask('clash',{path:p,here:objs[p],there:got[p]});if(!a)return{stopped:true};if(a==='here')put[p]=txt[p];else{set[p]=got[p];if(a==='both'){const id=Math.random().toString(36).slice(2,9),q=p.split('/')[0]+`/${id}.json`;set[q]={...objs[p],id,name:`${objs[p].name} (this device)`};put[q]=1}}}}
    // Something changed here while we were waiting: start over
    const again=await local();if([...Object.keys(set),...Object.keys(put),...P.dropHere].some(p=>(again[p]?stable(again[p]):'')!==(txt[p]||'')))continue;
    if(Object.keys(set).length||P.dropHere.length){await apply(set,P.dropHere);const now=await local();for(const p of Object.keys(set)){if(!now[p]){delete nB[p];continue}const t=stable(now[p]),h=await sha(t);if(put[p])put[p]=t;nB[p]={l:h,r:R[p]}}P.dropHere.forEach(p=>delete nB[p])}
    let end=head;const n=Object.keys(put).length;
    // Remember what arrived before sending anything, so a failed send can't undo it
    mem.save(nB,n||P.dropThere.length?mem.head:head);
    if(n||P.dropThere.length){try{end=await H.write(head,T.tree,put,P.dropThere,`${n} saved${P.dropThere.length?`, ${P.dropThere.length} removed`:''}`)}catch(e){if(e.code==='moved')continue;throw e}for(const p in put){const h=await sha(put[p]);nB[p]={l:h,r:h}}P.dropThere.forEach(p=>delete nB[p])}
    mem.save(nB,end);return{in:Object.keys(set).length,out:n,gone:P.dropHere.length+P.dropThere.length}}throw err('busy')}
