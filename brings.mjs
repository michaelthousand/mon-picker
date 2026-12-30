// Runs daily on GitHub. Adds up which Pokemon people lead and bring in public Showdown ladder replays for the current format.
// Keeps no names, links or logs: only the six, the order they came in, who Mega Evolved, the result and a rounded rating.
import {readFile,writeFile} from 'node:fs/promises';
import {parse,idOf} from './site/replay.js';
const R=process.env.PS||'https://replay.pokemonshowdown.com',F=new URL('site/brings.json',import.meta.url),HOUR=3600,KEEP=21,PER_HOUR=[[1400,9999,22],[1100,1400,16]],CAP=4,END=Date.now()+(+process.env.MINUTES||9)*6e4,GAP=+(process.env.GAP??120);
const json=async p=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8')),D=await json('site/pokemon.json');
const bot=n=>/(^|[^a-z])bots?([^a-z]|$)|bot$|stockvish/i.test(n)||/[a-z]Bot([^a-z]|$)/.test(n);
const sid=n=>{for(let s=n;s;s=s.includes('-')?s.slice(0,s.lastIndexOf('-')):''){const o=D.find(o=>o.sid===idOf(s))||D.find(o=>!o.mega&&idOf(o.species)===idOf(s));if(o)return o.mega?idOf(o.species):o.sid}return null};
const dexNo=n=>D.find(o=>o.sid===sid(n))?.dex??n;
const get=async p=>{await new Promise(r=>setTimeout(r,GAP));const r=await fetch(R+p,{headers:{'user-agent':'mon-picker daily lead and bring counts (personal project)'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
// Whichever Champions VGC ladder has the most recent replays is the current one, so a new regulation is picked up by itself.
let old=null;try{old=JSON.parse(await readFile(F,'utf8'))}catch{}
const seenF={};try{for(let i=0,b='';i<6;i++){const q=await get('/search.json'+b);for(const x of q){const f=x.id.split('-')[0];if(/^gen\d+championsvgc\d{4}reg[a-z0-9]+$/.test(f)&&!/bo\d$/.test(f))seenF[f]=(seenF[f]||0)+1}if(q.length<50)break;b='?before='+q[49].uploadtime}}catch(e){console.log('format check',e.message)}
const fmt=Object.entries(seenF).sort((a,b)=>b[1]-a[1])[0]?.[0]||old?.format;if(!fmt){console.log('no format found, nothing changed');process.exit(0)}console.log('format',fmt);
const out=old?.v===2&&old.format===fmt?old:{v:2,format:fmt,mons:[],hours:[],days:{}};
const num=s=>{let i=out.mons.indexOf(s);if(i<0)i=out.mons.push(s)-1;return i.toString(36).padStart(2,'0')};
// One side of one game: six Pokemon (leads, then the back, then the rest), how many came in, which one Mega Evolved, result, rating in hundreds
export function encode(g,k){const s=g.sides[k],ids=s.mons.map(m=>sid(m.species));if(s.mons.length!==6||ids.some(x=>!x)||s.mons.filter(m=>m.lead).length!==2||!g.turns||!g.winner)return null;
  const o=s.mons.map((m,i)=>({m,i})).sort((a,b)=>(a.m.order??9)-(b.m.order??9)),seen=o.filter(x=>x.m.order!==null).length,z=s.special[0]?o.findIndex(x=>x.i===s.special[0].i):-1;
  return o.map(x=>num(ids[x.i])).join('')+seen+(z<0?'-':z)+(g.winner===k?'w':g.winner==='tie'?'t':'l')+Math.min(35,Math.floor((s.after??s.rating??1000)/100)).toString(36)}
const now=Math.floor(Date.now()/1000/HOUR),day=h=>new Date(h*HOUR*1000).toISOString().slice(0,10),done=new Set(out.hours),count={};let games=0,sides=0,fails=0;
for(let h=now-1;h>=now-24*(+process.env.BACK||3);h--){if(done.has(h))continue;if(Date.now()>END||fails>25){console.log('stopped early');break}
  try{let list=[],before=(h+1)*HOUR;
    for(let i=0;i<4;i++){const q=await get(`/search.json?format=${fmt}&before=${before}`);const a=q.filter(x=>x.uploadtime>=h*HOUR&&x.format&&idOf(x.id.split('-')[0])===fmt);list.push(...a);if(q.length<51||a.length<q.length)break;before=q[49].uploadtime}
    list=[...new Map(list.map(x=>[x.id,x])).values()].filter(x=>x.rating&&!x.password&&x.players.some(p=>!bot(p)));
    const d=day(h),add=[];
    // Some from the top of the ladder and some from the middle, skipping games where both players have been counted enough
    for(const[lo,hi,most]of PER_HOUR){let took=0;for(const x of list){if(took>=most||Date.now()>END)break;if(x.rating<lo||x.rating>=hi||x.players.every(p=>bot(p)||(count[d+idOf(p)]||0)>=CAP))continue;
      try{took++;const g=parse((await get(`/${x.id}.json`)).log,dexNo);games++;
        for(const k of['p1','p2']){const n=d+idOf(g.sides[k].name);if(bot(g.sides[k].name)||(count[n]||0)>=CAP)continue;const e=encode(g,k);if(e){add.push(e);count[n]=(count[n]||0)+1;sides++}}}catch(e){fails++;console.log('  ',e.message)}}}
    if(add.length)out.days[d]=[...(out.days[d]?[out.days[d]]:[]),...add].join(' ');done.add(h)}catch(e){fails++;console.log('hour',h,e.message)}}
const first=day(now-24*KEEP);for(const d in out.days)if(d<first)delete out.days[d];out.hours=[...done].filter(h=>h>=now-24*(KEEP+1)).sort((a,b)=>b-a);
if(sides||!Object.keys(out.days).length)await writeFile(F,JSON.stringify(out)+'\n');
console.log(`${games} games, ${sides} sides added.`,Object.entries(out.days).map(([d,s])=>d+': '+s.split(' ').length).join(', '));
