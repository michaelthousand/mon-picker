// Runs daily on GitHub. Refreshes site/meta.json with current usage and the newest working data package.
// Any step that fails or looks wrong keeps the previous value.
import {readFile,writeFile} from 'node:fs/promises';
const F=new URL('site/meta.json',import.meta.url),B=process.env.PIKA||'https://www.pikalytics.com';
const old=JSON.parse(await readFile(F,'utf8')),out={...old},id=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const page=async p=>{const r=await fetch(B+p,{headers:{'user-agent':'mon-picker daily refresh (personal project)'}});if(!r.ok)throw Error(`${p}: ${r.status}`);return r.text()};
const rows=t=>t.split('\n').filter(l=>/^\|\s*\d+\s*\|/.test(l)).map(l=>l.split('|').slice(1,-1).map(c=>c.replace(/\*\*|\[|\]\([^)]*\)/g,'').trim()));
// Pikalytics comes first every day. When it turns us away, that's the only request it gets: usage then comes from the ladder replays
// we already count (brings.json), and items, moves and abilities from Pokemon Champions Battle Data, on the pages we load for spreads anyway.
let pika=false;const need=()=>{if(!pika)throw Error('Pikalytics unavailable')};
const step=async(n,f)=>{try{await f();console.log('ok  ',n)}catch(e){console.log('kept',n,'-',e.message)}};
await step('usage',async()=>{
  const t=await page('/ai/pokedex'),b=rows(t.slice(t.indexOf('Pokemon by Usage'))).map(c=>[id(c[1]),parseFloat(c[2])]).filter(x=>x[0]&&x[1]>0).slice(0,50);
  const format=/\*\*Format\*\*:\s*(.+)/.exec(t)?.[1].trim(),date=/\*\*Data Updated\*\*:\s*(\d{4}-\d\d-\d\d)/.exec(t)?.[1];
  if(b.length<30||!date||!/Champions VGC/.test(format||''))throw Error(`unexpected page (${b.length} rows, ${format})`);
  Object.assign(out,{base:b,date,format});pika=true});
await step('megas',async()=>{need();
  const fix={tatsugirimega:'tatsugiricurlymega',meowsticmega:'meowsticmmega'},t=await page('/ai/megas'),head=t.split('\n').find(l=>/\|\s*Mega\s*\|/.test(l)&&/Games/.test(l));
  const g=head.split('|').slice(1,-1).map(c=>c.trim()).indexOf('Games');
  const m=rows(t.slice(t.indexOf(head))).filter(c=>/^Mega /.test(c[1])).map(c=>{const w=c[1].slice(5).trim(),z=/ ([XYZ])$/.exec(w)?.[1]||'',k=id(z?w.slice(0,-2):w)+'mega'+z.toLowerCase();return[fix[k]||k,+c[g].replace(/,/g,'')]}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,25);
  if(m.length<15)throw Error(`only ${m.length} rows`);out.mega=m.map(x=>x[0])});
// Each popular Pokemon's most common nature, spread, ability, items and moves. One that fails keeps its last known set.
const links=new Map; // each form's own tournament page, found on its species page
await step('sets',async()=>{need();
  const D=JSON.parse(await readFile(new URL('site/pokemon.json',import.meta.url),'utf8')),slug={},t=await page('/ai/pokedex');
  for(const c of rows(t.slice(t.indexOf('Pokemon by Usage'))))slug[id(c[1])]=c[1].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const fix={tatsugiricurly:'tatsugiri'},want=new Set(out.base.map(x=>x[0]));
  for(const m of out.mega){const o=D.find(x=>x.sid===m),b=o&&D.filter(x=>x.dex===o.dex&&!x.mega);if(b?.length&&!b.some(x=>want.has(x.sid)))want.add(fix[b[0].sid]||b[0].sid)}
  const sets={...old.sets};let n=0;links.clear();
  for(const k of want){try{
    const p=await page('/ai/pokemon/'+(slug[k]||k)),x={},part=(h,m)=>{const i=p.indexOf('## Common '+h);return i<0?[]:[...p.slice(i+10,(p.indexOf('\n## ',i+5)+1||p.length+1)-1).matchAll(/^- \*\*(.+?)\*\*: ([\d.]+)%/gm)].map(q=>[q[1],+(+q[2]).toFixed(1)]).filter(q=>q[1]>0).slice(0,m)};
    if(!p.includes(out.format))throw Error('another format');
    for(const q of p.matchAll(/\/ai\/pokedex\/championstournaments\/([^)\s]+-Mega[^)\s]*)/g)){const s=id(decodeURIComponent(q[1])),m=s==='floetteeternalmega'?'floettemega':s==='meowsticmega'?'meowsticmmega':s;if(out.mega.includes(m)){links.set(m,q[1]);links.set(k,q[1].replace(/-Mega.*$/,''))}}
    const l=/\*\*Top on ladder\*\*: (\w+) nature \(([\d.]+)%\), (.+?) SP spread \(([\d.]+)%\)/.exec(p);
    if(l){x.n=l[1];x.np=+l[2];x.spp=+l[4];x.sp=['HP','Atk','Def','SpA','SpD','Spe'].map(s=>+(new RegExp(`(\\d+) ${s}\\b`).exec(l[3])?.[1]||0));if(x.sp.some(v=>v>32)||x.sp.reduce((a,b)=>a+b,0)>66)throw Error('odd spread '+l[3])}
    x.abs=part('Abilities',4);x.ab=x.abs[0]?.[0];x.it=part('Items',10);x.mv=part('Moves',10);if(!x.ab||!x.mv.length)throw Error('no moves or ability');
    if(old.sets?.[k]?.spr){const{n,np,sp,spp,spr,na}=old.sets[k];Object.assign(x,{n,np,sp,spp,spr,na});if(old.sets[k].abs)x.abs=old.sets[k].abs}sets[k]=x;n++}catch(e){console.log('   ',k,'-',e.message)}
    await new Promise(r=>setTimeout(r,250))}
  if(n<want.size*.6)throw Error(`only ${n} of ${want.size}`);
  out.sets=Object.fromEntries([...want].filter(k=>sets[k]).map(k=>[k,sets[k]]));console.log('    sets',n,'of',want.size)});
// The ten most common spreads and natures from in-game ranked battles. Pikalytics' single spread stays as the fallback.
await step('forms',async()=>{need(); // moves of a Mega and of its base form, kept apart
  const f={...old.forms};let n=0;
  for(const[k,u]of links){try{const p=await page('/ai/pokedex/championstournaments/'+u),i=p.indexOf('## Common Moves');if(i<0)throw Error('no moves');
    const mv=[...p.slice(i+10,(p.indexOf('\n## ',i+5)+1||p.length+1)-1).matchAll(/^- \*\*(.+?)\*\*: ([\d.]+)%/gm)].map(q=>[q[1],+(+q[2]).toFixed(1)]).filter(q=>q[1]>0).slice(0,10);if(mv.length<4)throw Error('too few moves');f[k]=mv;n++}catch(e){console.log('   ',k,'-',e.message)}
    await new Promise(z=>setTimeout(z,250))}
  if(!n)throw Error('none loaded');out.forms=Object.fromEntries(Object.entries(f).filter(([k])=>links.has(k)));console.log('    forms',n,'of',links.size)});
if(pika)out.src='pika';else await step('ladder usage',async()=>{
  const J=JSON.parse(await readFile(new URL('site/brings.json',import.meta.url),'utf8')),D=JSON.parse(await readFile(new URL('site/pokemon.json',import.meta.url),'utf8')),days=Object.keys(J.days).sort().slice(-7),on={},mg={};let n=0;
  for(const d of days)for(const s of J.days[d].split(' ')){if(s.length!==16)continue;const m=[0,2,4,6,8,10].map(i=>J.mons[parseInt(s.slice(i,i+2),36)]);n++;new Set(m).forEach(k=>on[k]=(on[k]||0)+1);const z=m[s[13]];if(z)mg[z]=(mg[z]||0)+1}
  if(n<1500)throw Error(`only ${n} teams`);
  const base=Object.entries(on).filter(q=>D.some(o=>o.sid===q[0]&&!o.mega)).sort((a,b)=>b[1]-a[1]).slice(0,50).map(([k,v])=>[k,+(100*v/n).toFixed(2)]),mega=[];
  // Which Mega it was, for those with two: split by how many carry each stone
  for(const k in mg){const b=D.find(o=>o.sid===k&&!o.mega),F=D.filter(o=>o.mega&&o.dex===b?.dex);if(!F.length)continue;const it=old.sets?.[k]?.it||[],w=F.map(o=>{const e=/([xyz])$/.exec(o.sid.replace(/^.*mega/,''))?.[1];return e?it.find(q=>q[0].endsWith(' '+e.toUpperCase()))?.[1]||0:1}),T=w.reduce((a,b)=>a+b,0);
    if(T)F.forEach((o,i)=>w[i]&&mega.push([o.sid,mg[k]*w[i]/T]));else mega.push([F[0].sid,mg[k]])}
  if(base.length<40||mega.length<15)throw Error('too few');mega.sort((a,b)=>b[1]-a[1]);out.base=base;out.mega=mega.slice(0,25).map(q=>q[0]);out.date=days.at(-1);out.src='ladder';
  const want=new Set(base.map(q=>q[0]));for(const m of out.mega){const o=D.find(x=>x.sid===m),b=D.filter(x=>x.dex===o.dex&&!x.mega);if(!b.some(x=>want.has(x.sid)))want.add(b[0].sid)}
  out.sets=Object.fromEntries([...want].map(k=>[k,{...old.sets?.[k]}]));console.log('   ',n,'teams,',Object.values(out.sets).filter(s=>!s.mv).length,'new')});
await step('spreads',async()=>{
  let dx=null;try{dx=(await import('@pkmn/dex')).Dex}catch{}const lost=[],diff=[];
  const C=process.env.CBD||'https://championsbattledata.com',F=['hp_points','attack_points','defense_points','sp_atk_points','sp_def_points','speed_points'],ids=Object.keys(out.sets||{});let n=0,day='',ab=0;const cats=new Set;
  for(const k of ids){try{
    const q=await fetch(`${C}/api/battle/Doubles/${k}?days=1`,{headers:{'user-agent':'mon-picker daily refresh (personal project)'}});if(!q.ok)throw Error(q.status);
    const j=await q.json(),d=j.daily?.[0];if(j.showdownId!==k||!d)throw Error('no data');
    const of=c=>d.rows.filter(x=>x.category===c&&x.percentage_value>0).sort((a,b)=>a.rank-b.rank),spr=of('stat_points').slice(0,10).map(x=>[F.map(f=>+x[f]||0),x.percentage_value]),na=of('stat_alignment').slice(0,10).map(x=>[x.name,x.percentage_value]);
    const abs=[...new Set(d.rows.map(x=>x.category))].filter(c=>(cats.add(c),/abilit/i.test(c))).flatMap(of).slice(0,4).map(x=>[x.name,x.percentage_value]).filter(q=>q[0]);if(abs.length)ab++;const list=(c,g)=>dx?of(c).map(x=>[dx[g].get(x.name||''),x.percentage_value]).filter(q=>q[0].exists).slice(0,10).map(q=>[q[0].name,+(+q[1]).toFixed(1)]):[],mv=list('move','moves'),it=list('held_item','items');
    if(!spr.length||!na.length||spr.some(([s])=>s.some(v=>v<0||v>32)||s.reduce((a,b)=>a+b,0)>66))throw Error('unexpected rows');
    Object.assign(out.sets[k],{n:na[0][0],np:na[0][1],na,sp:spr[0][0],spp:spr[0][1],spr,...(abs.length?{abs}:{})});if(!pika&&mv.length>=4&&it.length&&abs.length){const was=out.sets[k].it?.[0],stone=q=>/ite( [XYZ])?$/.test(q[0])&&q[0]!=='Eviolite';if(was&&stone(was)&&was[1]>=50&&!it.some(stone))lost.push(k);else{if(out.sets[k].mv)diff.push(`${k}: ${out.sets[k].mv.slice(0,4).map(q=>q.join(' ')).join(', ')} -> ${mv.slice(0,4).map(q=>q.join(' ')).join(', ')} | ${out.sets[k].it.slice(0,2).map(q=>q.join(' ')).join(', ')} -> ${it.slice(0,2).map(q=>q.join(' ')).join(', ')}`);Object.assign(out.sets[k],{mv,it,ab:abs[0][0]})}}n++;day=d.date.split('_').reverse().join('-')}catch(e){console.log('   ',k,'-',e.message)}
    await new Promise(z=>setTimeout(z,250))}
  if(n)out.spreadDate=day;for(const k in out.sets)if(!out.sets[k].mv||!out.sets[k].ab)delete out.sets[k];if(!pika)console.log('    items and moves for',Object.keys(out.sets).length,'| no Mega Stone listed, kept old:',lost.join(' ')||'none','\n   ',diff.slice(0,8).join('\n    '));console.log('    spreads',n,'of',ids.length,'abilities',ab,'categories',[...cats].join(' '));if(n<ids.length*.6)throw Error('mostly unavailable')});
// Common items for everyone outside the popular list, 60 a day: ones never looked up first, by how often ladder teams have them, then the oldest.
await step('items',async()=>{
  const{Dex:dx}=await import('@pkmn/dex'),C=process.env.CBD||'https://championsbattledata.com',J=JSON.parse(await readFile(new URL('site/brings.json',import.meta.url),'utf8')),D=JSON.parse(await readFile(new URL('site/pokemon.json',import.meta.url),'utf8')),on={};
  for(const d of Object.keys(J.days).sort().slice(-7))for(const s of J.days[d].split(' '))for(let i=0;i<12;i+=2){const k=J.mons[parseInt(s.slice(i,i+2),36)];on[k]=(on[k]||0)+1}
  const items={...old.items},today=new Date().toISOString().slice(0,10),want=D.filter(o=>!o.mega&&!out.sets?.[o.sid]?.it?.length).map(o=>o.sid).sort((a,b)=>(items[a]?.d||'').localeCompare(items[b]?.d||'')||(on[b]||0)-(on[a]||0)).slice(0,60);let n=0,bad=0;
  for(const k of want){try{const q=await fetch(`${C}/api/battle/Doubles/${k}?days=1`,{headers:{'user-agent':'mon-picker daily refresh (personal project)'}});if(q.status===403||q.status===429)throw Error('stop '+q.status);if(!q.ok)throw Error(q.status);
      const j=await q.json(),r=j.daily?.[0]?.rows||[],it=j.showdownId!==k?[]:r.filter(x=>x.category==='held_item'&&x.percentage_value>0).sort((a,b)=>a.rank-b.rank).map(x=>[dx.items.get(x.name||''),x.percentage_value]).filter(q=>q[0].exists).slice(0,8).map(q=>[q[0].name,+(+q[1]).toFixed(1)]);items[k]={d:today,it:it.length?it:items[k]?.it||[]};if(it.length)n++}
    catch(e){if(/^stop/.test(e.message)){console.log('    turned away, leaving the rest for tomorrow');break}bad++;if(/^(404|400)$/.test(e.message))items[k]={d:today,it:items[k]?.it||[]}}
    await new Promise(z=>setTimeout(z,400))}
  out.items=items;console.log('    items for',n,'more,',bad,'not found,',Object.values(items).filter(x=>x.it.length).length,'in all');if(!n)throw Error('none loaded')});
await step('data package',async()=>{
  const{Dex}=await import('@pkmn/dex'),mod=await import('@pkmn/mods/champions'),d=Dex.mod('champions',mod);
  const v=JSON.parse(await readFile('node_modules/@pkmn/dex/package.json','utf8')).version,w=JSON.parse(await readFile('node_modules/@pkmn/mods/package.json','utf8')).version;
  if(v!==w||!d.species.get('salamencemega').exists||Object.keys(mod.Learnsets).length<200)throw Error(`version ${v}/${w} failed checks`);out.pkg=v});
await writeFile(F,JSON.stringify(out)+'\n');console.log(out.format,out.date,out.pkg);
