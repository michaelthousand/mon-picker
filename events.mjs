// Runs daily on GitHub. Collects the top three teams from finished online tournaments in the current regulation,
// from the public Limitless API (https://docs.limitlesstcg.com/developer). Keeps team sheets and records, not player names.
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {idOf} from './site/replay.js';
const R=process.env.LIM||'https://play.limitlesstcg.com/api',F=new URL('site/events.json',import.meta.url),DAY=864e5,KEEP=28,MIN=24,TOP=3,MOST=+(process.env.MOST||110),GAP=+(process.env.GAP??1500);
const D=JSON.parse(await readFile(new URL('site/pokemon.json',import.meta.url),'utf8'));
export const sid=n=>{for(let s=String(n||'');s;s=s.includes('-')?s.slice(0,s.lastIndexOf('-')):''){const o=D.find(o=>!o.mega&&o.sid===idOf(s))||D.find(o=>!o.mega&&idOf(o.species)===idOf(s));if(o)return o.sid}return null};
const txt=(s,n)=>String(s||'').replace(/[\p{Cc}\p{Cf}]/gu,'').replace(/\s+/g,' ').trim().slice(0,n);
// The regulation most events in the last week were played in
export const current=L=>{const c={},t=Math.max(...L.map(x=>+new Date(x.date)));for(const x of L)if(/^[A-Z]-[A-Z]$/.test(x.format)&&t-new Date(x.date)<7*DAY)c[x.format]=(c[x.format]||0)+1;return Object.entries(c).sort((a,b)=>b[1]-a[1])[0]?.[0]||null};
// Events with their own restrictions don't say much about the format
const ODD=/mono|draft|random|\buu\b|\bru\b|\blc\b|little cup|off.?meta|no.?megas?\b|\bbans?\b|banned|inverse|scramble|themed?\b|team battle|teams of/i;
export const wanted=(x,reg)=>{const said=/\bM[- ]?([A-Z])\b/i.exec(x.name)?.[1]?.toUpperCase();return x.players>=MIN&&!ODD.test(x.name)&&(x.format===reg?!said||said===reg.at(-1):x.format==='CUSTOM'&&said===reg.at(-1))};
export function sheet(list){if(!Array.isArray(list)||list.length!==6)return null;const t=list.map(m=>[sid(m.id)||sid(m.name),txt(m.item,40),txt(m.ability,40),txt(m.nature,12),(m.attacks||[]).slice(0,4).map(idOf)]);return t.every(m=>m[0]&&m[4].length)&&new Set(t.map(m=>m[0])).size===6?t:null}
export function podium(S){const A=(Array.isArray(S)?S:[]).filter(p=>p.placing>=1&&p.placing<=TOP).sort((a,b)=>a.placing-b.placing).map(p=>({p:p.placing,r:[p.record?.wins|0,p.record?.losses|0,p.record?.ties|0],t:sheet(p.decklist)})).filter(p=>p.t);return A.length>=2&&A[0].p===1?A:null}
async function run(){
  let wait=0;const get=async p=>{await new Promise(r=>setTimeout(r,GAP+wait));const r=await fetch(R+p,{headers:{'user-agent':'mon-picker daily tournament top 3 (personal project, github.com/Michaelthousand/mon-picker)'},signal:AbortSignal.timeout(30000)});
    const left=r.headers.get('x-ratelimit-remaining')??r.headers.get('ratelimit-remaining');if(left!==null&&+left<3)wait=15000;else wait=0;if(r.status===429)throw Object.assign(Error('rate limited'),{stop:true});if(!r.ok)throw Error(r.status);return r.json()};
  let old=null;try{old=JSON.parse(await readFile(F,'utf8'))}catch{}
  const now=Date.now(),L=[];for(let p=1;p<=8;p++){const q=await get(`/tournaments?game=VGC&limit=100&page=${p}`);if(!Array.isArray(q)||!q.length)break;L.push(...q);if(now-new Date(q.at(-1).date)>KEEP*DAY)break}
  const reg=current(L);if(!reg){console.log('no regulation found, nothing changed');return}
  const keep=new Map((old?.reg===reg?old.events:[]).filter(e=>now-e.d<KEEP*DAY).map(e=>[e.id,e])),none=new Set(old?.reg===reg?old.none||[]:[]);
  // Top cuts can finish a day or two later, so recent events are read again
  const todo=[...new Map(L.map(x=>[x.id,x])).values()].filter(x=>{const a=now-new Date(x.date);return a>10*36e5&&a<KEEP*DAY&&wanted(x,reg)&&(a<3*DAY||!keep.has(x.id)&&!none.has(x.id))}).sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,MOST);
  console.log(`${reg}: ${L.length} listed, ${todo.length} to read`);let got=0,fails=0;
  for(const x of todo){try{const top=podium(await get(`/tournaments/${x.id}/standings`));if(top){keep.set(x.id,{id:x.id,n:txt(x.name,90),d:+new Date(x.date),c:x.players,top});none.delete(x.id);got++}else if(now-new Date(x.date)>3*DAY)none.add(x.id)}catch(e){console.log('  ',x.id,e.message);if(e.stop||++fails>8)break}}
  const ids=new Set(L.map(x=>x.id)),events=[...keep.values()].sort((a,b)=>b.d-a.d);
  if(events.length||old?.reg!==reg)await writeFile(F,JSON.stringify({v:1,reg,at:new Date().toISOString().slice(0,10),events,none:[...none].filter(i=>ids.has(i))})+'\n');
  console.log(`${got} read, ${events.length} kept, ${none.size} without team sheets`)}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await run();
