// One-time sample of public ladder replays for fitting the "who's ahead" score. Player names and nicknames are taken out before anything is saved.
import {writeFile} from 'node:fs/promises';import {gzipSync} from 'node:zlib';
const R='https://replay.pokemonshowdown.com',HOUR=3600,GAP=130,END=Date.now()+(+process.env.MINUTES||40)*6e4,MAX=+process.env.MAX||5200,idOf=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const KEEP=new Set('gen tier gametype rated player teamsize poke start turn t: switch drag replace move -damage -heal -sethp faint -miss -immune -fail -notarget -block -activate -crit -supereffective -resisted -curestatus -prepare -hitcount cant -boost -unboost -setboost -clearboost -clearallboost -clearnegativeboost -swapboost -copyboost -invertboost -ability -endability -item -enditem -weather -fieldstart -fieldend -sidestart -sideend -swapsideconditions -status -start -end detailschange -formechange -mega -primal -burst -terastallize -transform -singleturn -singlemove -mustrecharge upkeep -message win tie'.split(' '));
export function clean(log){const L=log.replace(/\r/g,'').split('\n'),names={},nick={};for(const l of L){const p=l.split('|');if(p[1]==='player'&&p[3]&&!names[p[2]])names[p[2]]=p[3]}
  const id=s=>s.replace(/^((?:\[of\] )?)(p[12])([a-c]?): (.*)$/,(m,o,s,sl,n)=>`${o}${s}${sl}: ${nick[s+n]??(n===names[s]?s:'?')}`),out=[];
  for(const l of L){if(l==='|'||l===''){out.push('|');continue}const p=l.split('|'),c=p[1];if(p[0]!==''||!KEEP.has(c))continue;
    if(c==='player'){if(p[3])out.push(`|player|${p[2]}|${p[2]}||${p[5]||''}`);continue}
    if(c==='win'){out.push(`|win|${names.p1===p[2]?'p1':names.p2===p[2]?'p2':'?'}`);continue}
    if(c==='-message'){if(/forfeited/.test(l))out.push('|-message|x forfeited.');else if(/inactivity|ran out of time/.test(l))out.push('|-message|x lost due to inactivity.');continue}
    if(c==='switch'||c==='drag'||c==='replace'){const m=/^(p[12])[a-c]?: (.*)$/.exec(p[2]);if(m)nick[m[1]+m[2]]??=p[3].split(',')[0]}
    out.push(p.map((x,i)=>i>1?id(x):x).join('|'))}
  return out.join('\n').replace(/(\n\|)+(?=\n)/g,'\n|')}
const get=async p=>{await new Promise(r=>setTimeout(r,GAP));const r=await fetch(R+p,{headers:{'user-agent':'mon-picker one-time turn sample (personal project)'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status);return r.json()};
const fmt=process.env.FMT,now=Math.floor(Date.now()/1000/HOUR),out=[],count={};let fails=0;
// Spread over the last six days, visiting hours in a scattered order so an early stop still covers all of them
const hours=Array.from({length:144},(_,i)=>now-1-(i*61)%144);
for(const h of hours){if(Date.now()>END||out.length>=MAX||fails>60)break;try{let list=[],before=(h+1)*HOUR;for(let i=0;i<4;i++){const q=await get(`/search.json?format=${fmt}&before=${before}`),a=q.filter(x=>x.uploadtime>=h*HOUR);list.push(...a);if(q.length<51||a.length<q.length)break;before=q[49].uploadtime}
  list=list.filter(x=>x.rating>=1100&&!x.password&&!x.players.some(p=>/bot/i.test(p))).sort((a,b)=>b.rating-a.rating);let took=0;
  for(const x of list){if(took>=40||Date.now()>END)break;if(x.players.some(p=>(count[idOf(p)]||0)>=25))continue;try{took++;const j=await get(`/${x.id}.json`);x.players.forEach(p=>count[idOf(p)]=(count[idOf(p)]||0)+1);out.push({r:x.rating,h,log:clean(j.log)})}catch(e){fails++}}}catch(e){fails++;console.log(h,e.message)}}
console.log(out.length,'games',fails,'fails');if(out.length)await writeFile(new URL('games.json.gz',import.meta.url),gzipSync(JSON.stringify(out),{level:9}));
