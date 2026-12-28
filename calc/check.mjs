// Run after building a new damage engine: node calc/check.mjs <file>. Fails if it no longer gives a known answer
// or misses popular Pokemon. Also lists where the engine and the app's data package disagree.
import {readFile,writeFile} from 'node:fs/promises';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const{Generations,calculate,Pokemon,Move,Field}=await import(pathToFileURL(resolve(process.argv[2])).href),g=Generations.get(0),J=async f=>JSON.parse(await readFile(new URL('../site/'+f,import.meta.url),'utf8'));
const r=calculate(g,new Pokemon(g,'Garchomp',{nature:'Jolly',evs:{atk:32,spe:32},item:'Life Orb'}),new Pokemon(g,'Incineroar',{nature:'Careful',evs:{hp:32,def:14,spd:20}}),new Move(g,'Earthquake'),new Field({gameType:'Doubles'})).range();
if(r.join()!=='159,190')throw Error('Garchomp Earthquake into Incineroar gave '+r);
const m=calculate(g,new Pokemon(g,'Meganium-Mega',{ability:'Mega Sol'}),new Pokemon(g,'Incineroar'),new Move(g,'Weather Ball'),new Field({gameType:'Doubles',weather:'Rain'}));
if(m.move.type!=='Fire')throw Error('Mega Sol Weather Ball is '+m.move.type);
const meta=await J('meta.json'),pop=[...meta.base.map(x=>x[0]),...meta.mega],gone=pop.filter(k=>!g.species.get(k));
if(gone.length>5)throw Error('Missing popular Pokemon: '+gone);
const out=['Popular Pokemon missing from the engine: '+(gone.join(', ')||'none')];
try{const{Dex}=await import('@pkmn/dex'),mod=await import('@pkmn/mods/champions'),d=Dex.mod('champions',mod);
  for(const o of await J('pokemon.json')){const a=d.species.get(o.sid),b=g.species.get(o.sid);if(!b){out.push('species missing: '+o.sid);continue}
    const S=k=>['hp','atk','def','spa','spd','spe'].map(q=>k.baseStats[q]).join('/');if(S(a)!==S(b)||a.types.join()!==b.types.join())out.push(`${o.sid}: data ${S(a)} ${a.types}, engine ${S(b)} ${b.types}`)}
  const ids=new Set(Object.values(mod.Learnsets).flatMap(l=>Object.keys(l.learnset||{})));
  for(const i of[...ids].sort()){const a=d.moves.get(i),b=g.moves.get(i);if(a.category==='Status')continue;if(!b){out.push('move missing: '+a.name);continue}
    const mv=new Move(g,a.name),A=[a.basePower,a.type,a.category,/^allAdj/.test(a.target)?a.target:'one'].join(' '),B=[b.basePower,mv.type,mv.category,/^allAdj/.test(mv.target)?mv.target:'one'].join(' ');if(A!==B)out.push(`${a.name}: data ${A}, engine ${B}`)}
}catch(e){out.push('Data package not compared: '+e.message)}
await writeFile(new URL('report.txt',import.meta.url),out.join('\n')+'\n');console.log(out.join('\n'));
