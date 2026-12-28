// Runs daily on GitHub. Refreshes site/meta.json with current usage and the newest working data package.
// Any step that fails or looks wrong keeps the previous value.
import {readFile,writeFile} from 'node:fs/promises';
const F=new URL('site/meta.json',import.meta.url),B=process.env.PIKA||'https://www.pikalytics.com';
const old=JSON.parse(await readFile(F,'utf8')),out={...old},id=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const page=async p=>{const r=await fetch(B+p,{headers:{'user-agent':'mon-picker daily refresh (personal project)'}});if(!r.ok)throw Error(`${p}: ${r.status}`);return r.text()};
const rows=t=>t.split('\n').filter(l=>/^\|\s*\d+\s*\|/.test(l)).map(l=>l.split('|').slice(1,-1).map(c=>c.replace(/\*\*|\[|\]\([^)]*\)/g,'').trim()));
const step=async(n,f)=>{try{await f();console.log('ok  ',n)}catch(e){console.log('kept',n,'-',e.message)}};
await step('usage',async()=>{
  const t=await page('/ai/pokedex'),b=rows(t.slice(t.indexOf('Pokemon by Usage'))).map(c=>[id(c[1]),parseFloat(c[2])]).filter(x=>x[0]&&x[1]>0).slice(0,50);
  const format=/\*\*Format\*\*:\s*(.+)/.exec(t)?.[1].trim(),date=/\*\*Data Updated\*\*:\s*(\d{4}-\d\d-\d\d)/.exec(t)?.[1];
  if(b.length<30||!date||!/Champions VGC/.test(format||''))throw Error(`unexpected page (${b.length} rows, ${format})`);
  Object.assign(out,{base:b,date,format})});
await step('megas',async()=>{
  const fix={tatsugirimega:'tatsugiricurlymega',meowsticmega:'meowsticmmega'},t=await page('/ai/megas'),head=t.split('\n').find(l=>/\|\s*Mega\s*\|/.test(l)&&/Games/.test(l));
  const g=head.split('|').slice(1,-1).map(c=>c.trim()).indexOf('Games');
  const m=rows(t.slice(t.indexOf(head))).filter(c=>/^Mega /.test(c[1])).map(c=>{const w=c[1].slice(5).trim(),z=/ ([XYZ])$/.exec(w)?.[1]||'',k=id(z?w.slice(0,-2):w)+'mega'+z.toLowerCase();return[fix[k]||k,+c[g].replace(/,/g,'')]}).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,25);
  if(m.length<15)throw Error(`only ${m.length} rows`);out.mega=m.map(x=>x[0])});
// Each popular Pokemon's most common nature, spread, ability, items and moves. One that fails keeps its last known set.
await step('sets',async()=>{
  const D=JSON.parse(await readFile(new URL('site/pokemon.json',import.meta.url),'utf8')),slug={},t=await page('/ai/pokedex');
  for(const c of rows(t.slice(t.indexOf('Pokemon by Usage'))))slug[id(c[1])]=c[1].toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const fix={tatsugiricurly:'tatsugiri'},want=new Set(out.base.map(x=>x[0]));
  for(const m of out.mega){const o=D.find(x=>x.sid===m),b=o&&D.filter(x=>x.dex===o.dex&&!x.mega);if(b?.length&&!b.some(x=>want.has(x.sid)))want.add(fix[b[0].sid]||b[0].sid)}
  const sets={...old.sets};let n=0;
  for(const k of want){try{
    const p=await page('/ai/pokemon/'+(slug[k]||k)),x={},part=(h,m)=>{const i=p.indexOf('## Common '+h);return i<0?[]:[...p.slice(i+10,(p.indexOf('\n## ',i+5)+1||p.length+1)-1).matchAll(/^- \*\*(.+?)\*\*: ([\d.]+)%/gm)].map(q=>[q[1],+(+q[2]).toFixed(1)]).filter(q=>q[1]>0).slice(0,m)};
    if(!p.includes(out.format))throw Error('another format');
    const l=/\*\*Top on ladder\*\*: (\w+) nature \(([\d.]+)%\), (.+?) SP spread \(([\d.]+)%\)/.exec(p);
    if(l){x.n=l[1];x.np=+l[2];x.spp=+l[4];x.sp=['HP','Atk','Def','SpA','SpD','Spe'].map(s=>+(new RegExp(`(\\d+) ${s}\\b`).exec(l[3])?.[1]||0));if(x.sp.some(v=>v>32)||x.sp.reduce((a,b)=>a+b,0)>66)throw Error('odd spread '+l[3])}
    x.ab=part('Abilities',1)[0]?.[0];x.it=part('Items',10);x.mv=part('Moves',10);if(!x.ab||!x.mv.length)throw Error('no moves or ability');
    sets[k]=x;n++}catch(e){console.log('   ',k,'-',e.message)}
    await new Promise(r=>setTimeout(r,250))}
  if(n<want.size*.6)throw Error(`only ${n} of ${want.size}`);
  out.sets=Object.fromEntries([...want].filter(k=>sets[k]).map(k=>[k,sets[k]]));console.log('    sets',n,'of',want.size)});
await step('data package',async()=>{
  const{Dex}=await import('@pkmn/dex'),mod=await import('@pkmn/mods/champions'),d=Dex.mod('champions',mod);
  const v=JSON.parse(await readFile('node_modules/@pkmn/dex/package.json','utf8')).version,w=JSON.parse(await readFile('node_modules/@pkmn/mods/package.json','utf8')).version;
  if(v!==w||!d.species.get('salamencemega').exists||Object.keys(mod.Learnsets).length<200)throw Error(`version ${v}/${w} failed checks`);out.pkg=v});
await writeFile(F,JSON.stringify(out)+'\n');console.log(out.format,out.date,out.pkg);
