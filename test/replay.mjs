// node test/replay.mjs
import{readFileSync as rd}from'fs';import assert from'assert';import{parse,judge,linksIn,logFrom,slim,idOf}from'../site/replay.js';
const at=p=>new URL(p,import.meta.url),D=JSON.parse(rd(at('../site/pokemon.json')));
const no=n=>{for(let s=n;s;s=s.includes('-')?s.slice(0,s.lastIndexOf('-')):''){const o=D.find(o=>o.sid===idOf(s))||D.find(o=>idOf(o.species)===idOf(s));if(o)return o.dex}return n};
const env={move:m=>({fakeout:'Fake Out',tailwind:'Tailwind',heatwave:'Heat Wave',closecombat:'Close Combat',swordsdance:'Swords Dance',earthquake:'Earthquake',icywind:'Icy Wind',sunnyday:'Sunny Day'})[m]||m,prio:m=>({fakeout:3,protect:4,detect:4,helpinghand:5})[m]||0};
const n=no,A=parse(slim(rd(at('game1.log'),'utf8')),no),B=parse(slim(rd(at('game2.log'),'utf8')),no);
const seen=s=>s.mons.filter(m=>m.order!==null).sort((a,b)=>a.order-b.order).map(m=>m.species+(m.lead?'*':'')).join();
assert.equal(A.winner,'p2');assert.equal(A.sides.p1.mons.length,6);assert.equal(A.sides.p2.mons.length,6);
assert.equal(seen(A.sides.p1),'Staraptor*,Regidrago*,Heatran,Basculegion');assert.equal(seen(A.sides.p2),'Armarouge*,Indeedee-F*,Staraptor,Kingambit');
assert.deepEqual([A.sides.p1.rating,A.sides.p1.after,A.sides.p2.after],[1696,1677,1730]);assert.deepEqual(A.sides.p1.special,[{kind:'mega',i:3,t:2,to:'Staraptor-Mega'}]);assert.equal(A.turns,4);
const j=(G,my,mine,foe,g)=>judge(g,G,my,n(mine),foe&&n(foe),env),is=(r,st,re)=>{assert.equal(r.st,st,JSON.stringify(r));if(re)assert.match(r.txt,re)};
is(j(A,'p1','Staraptor',null,{t:'sc',mv:'tailwind',when:'1'}),'no',/Too late, on turn 2/);is(j(A,'p1','Staraptor',null,{t:'sc',mv:'tailwind',when:'2'}),'yes',/turn 2/);
is(j(A,'p1','Staraptor',null,{t:'dis',mv:'ab:Intimidate',when:'1'}),'yes',/the lead/);is(j(A,'p1','Farigiraf',null,{t:'sc',mv:'trickroom'}),'skip',/didn't bring/);
is(j(A,'p1','Heatran','Staraptor',{t:'live',mv:'closecombat',n:1}),'no',/KO'd from 100%/);is(j(A,'p1','Heatran','Staraptor',{t:'ko',mv:'heatwave',n:1}),'no',/did 35%/);
is(j(A,'p1','Heatran','Sneasler',{t:'live',mv:'',n:1}),'skip',/never came in/);is(j(A,'p1','Regidrago','Indeedee-F',{t:'ko',mv:'',n:1}),'yes');is(j(A,'p1','Basculegion','Kingambit',{t:'live',mv:'',n:1}),'ask',/down to 2%/);
is(j(A,'p1','Basculegion','Staraptor',{t:'fast'}),'skip');is(j(A,'p1','Basculegion','Staraptor',{t:'fast',x:true}),'yes',/turn 3/);
assert.deepEqual(B.set,{n:3,id:'gen9championsvgc2026regmdbo3-2735837180'});assert.equal(B.end,'forfeit');assert.equal(B.winner,'p1');assert.deepEqual(B.sides.p2.mons[1].sheet.moves[2],'Detect');assert.equal(B.sides.p2.mons[1].order,1);
assert.deepEqual(B.sides.p2.special.map(s=>[s.kind,s.to,s.t]),[['tera','Fairy',3]]);assert.equal(B.sides.p1.special[0].to,'Garchomp-Mega-Z');
is(j(B,'p1','Sneasler',null,{t:'dis',mv:'fakeout'}),'no',/blocked by Protect/);is(j(B,'p1','Incineroar','Blaziken',{t:'dis',mv:'fakeout'}),'yes',/turn 3/);is(j(B,'p1','Incineroar','Dragapult',{t:'dis',mv:'fakeout'}),'no',/never on Dragapult/);
is(j(B,'p1','Garchomp',null,{t:'set',mv:'swordsdance'}),'yes');is(j(B,'p1','Garchomp','Dragapult',{t:'live',mv:'',n:1}),'no');is(j(B,'p1','Incineroar','Ninetales-Alola',{t:'dis',mv:'ab:Intimidate'}),'yes',/turn 2/);is(j(B,'p1','Incineroar','Blaziken',{t:'dis',mv:'ab:Intimidate'}),'no');
is(j(B,'p1','Sneasler','Blaziken',{t:'live',mv:'closecombat',n:1}),'yes',/did 60%/);is(j(B,'p2','Ninetales-Alola',null,{t:'wx',mv:'ab:Snow Warning',when:'1'}),'yes');is(j(B,'p1','Charizard',null,{t:'wx',mv:'sunnyday'}),'skip');is(j(B,'p1','Garchomp','Ninetales-Alola',{t:'ko',mv:'earthquake',n:1}),'yes');
is(j(A,'p1','Regidrago',null,{t:'kos',n:1}),'yes',/1 KO: Indeedee-F on turn 1 \(Draco Meteor\)/);is(j(A,'p1','Basculegion',null,{t:'kos',n:3}),'no',/Only 2/);is(j(A,'p1','Heatran',null,{t:'kos',n:1}),'no',/fainted on turn 2/);is(j(A,'p1','Farigiraf',null,{t:'kos',n:1}),'skip');is(j(B,'p1','Incineroar',null,{t:'kos',n:1}),'skip',/They quit/);
// Every faint in game 1 has an owner, and poison, contact damage and a partner's hit are credited correctly.
assert.equal(['p1','p2'].flatMap(k=>A.sides[k].mons.flatMap(m=>m.kos)).length,7);
const C=parse(rd(at('game2.log'),'utf8').replace('|-message|Foe forfeited.',`|-status|p2a: Dragapult|psn|[from] ability: Poison Touch|[of] p1b: Incineroar
|-damage|p2a: Dragapult|0 fnt|[from] psn
|faint|p2a: Dragapult
|move|p2b: Bird|Flare Blitz|p1b: Incineroar
|-damage|p1b: Incineroar|60/100
|-damage|p2b: Bird|0 fnt|[from] item: Rocky Helmet|[of] p1b: Incineroar
|faint|p2b: Bird`),no);is(j(C,'p1','Incineroar',null,{t:'kos',n:2}),'yes',/Dragapult on turn 3 \(poison\), Blaziken on turn 3 \(Rocky Helmet\)/);
assert.equal(B.events.find(e=>e.k==='move'&&e.m==='fakeout'&&e.t===3).hits[0].flinch,true);
assert.deepEqual(linksIn('x https://replay.pokemonshowdown.com/gen9championsvgc2026regmd-2735844379 y http://replay.pokemonshowdown.com/gen9championsvgc2026regmdbo3-2735841877-abc12pw?p2'),['gen9championsvgc2026regmd-2735844379','gen9championsvgc2026regmdbo3-2735841877-abc12pw']);
assert.ok(logFrom(JSON.stringify({log:rd(at('game1.log'),'utf8')})));assert.equal(logFrom('hello'),'');
console.log('replay reader: all checks passed');
