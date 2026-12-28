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
await step('data package',async()=>{
  const{Dex}=await import('@pkmn/dex'),mod=await import('@pkmn/mods/champions'),d=Dex.mod('champions',mod);
  const v=JSON.parse(await readFile('node_modules/@pkmn/dex/package.json','utf8')).version,w=JSON.parse(await readFile('node_modules/@pkmn/mods/package.json','utf8')).version;
  if(v!==w||!d.species.get('salamencemega').exists||Object.keys(mod.Learnsets).length<200)throw Error(`version ${v}/${w} failed checks`);out.pkg=v});
await writeFile(F,JSON.stringify(out)+'\n');console.log(out.format,out.date,out.pkg);
