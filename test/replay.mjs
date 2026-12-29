// node test/replay.mjs
import{readFileSync as rd}from'fs';import assert from'assert';import{patterns,parse,fromForm,judge,linksIn,logFrom,slim,idOf}from'../site/replay.js';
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
is(j(B,'p1','Garchomp',null,{t:'set',mv:'swordsdance'}),'yes');is(j(B,'p1','Garchomp','Dragapult',{t:'live',mv:'',n:1}),'no');is(j(B,'p1','Incineroar','Ninetales-Alola',{t:'dis',mv:'ab:Intimidate'}),'yes',/turn 2/);is(j(B,'p1','Incineroar','Blaziken',{t:'dis',mv:'ab:Intimidate'}),'skip',/ended early/);
is(j(B,'p1','Sneasler','Blaziken',{t:'live',mv:'closecombat',n:1}),'yes',/did 60%/);is(j(B,'p2','Ninetales-Alola',null,{t:'wx',mv:'ab:Snow Warning',when:'1'}),'yes');is(j(B,'p1','Charizard',null,{t:'wx',mv:'sunnyday'}),'skip');is(j(B,'p1','Garchomp','Ninetales-Alola',{t:'ko',mv:'earthquake',n:1}),'yes');
is(j(A,'p1','Regidrago',null,{t:'kos',n:1}),'yes',/1 KO: Indeedee-F on turn 1 \(Draco Meteor\)/);is(j(A,'p1','Basculegion',null,{t:'kos',n:3}),'no',/Only 2/);is(j(A,'p1','Heatran',null,{t:'kos',n:1}),'no',/fainted on turn 2/);is(j(A,'p1','Farigiraf',null,{t:'kos',n:1}),'skip');is(j(B,'p1','Incineroar',null,{t:'kos',n:1}),'ask',/quit with 3 left/);is(j(B,'p1','Incineroar',null,{t:'kos',n:2}),'skip',/ended early/);is(j(B,'p1','Garchomp',null,{t:'kos',n:4}),'no',/fainted on turn 3/);
// Left at home means it didn't come up, even for goals only you can judge. The side that quit isn't marked down either, but a miss is still a miss.
is(j(A,'p1','Farigiraf',null,{t:'own',txt:'x'}),'skip');is(j(A,'p1','Heatran',null,{t:'own',txt:'x'}),'ask');is(j(B,'p1','Incineroar',null,{t:'dis',mv:'icywind'}),'skip');is(j(B,'p1','Incineroar',null,{t:'dis',mv:'icywind',when:'2'}),'no');is(j(B,'p2','Dragapult',null,{t:'kos',n:2}),'skip');is(j(A,'p1','Basculegion',null,{t:'dis',mv:'icywind'}),'no');
{const me={six:['garchomp','sneasler','incineroar','charizard'],four:['sneasler','garchomp',null,null],mega:'',d:{sneasler:{ko:1,mv:['closecombat']},garchomp:{ko:0,out:true}}},them={six:['kingambit','raichu','heatran','pelipper'],four:['raichu','kingambit',null,null],mega:'',d:{raichu:{out:true}}},F=(end,res='w')=>fromForm({date:1,res,end,name:'',me,them},no),k=(G,q,n)=>j(G,'p1',q,null,{t:'kos',n});
is(k(F(''),'Sneasler',2),'no');is(k(F('ff'),'Sneasler',2),'ask');is(k(F('ff'),'Sneasler',3),'skip');is(k(F('ff'),'Garchomp',1),'no');is(k(F('ff','l'),'Sneasler',2),'skip');is(k(F('ff'),'Sneasler',1),'yes');is(j(F('ff'),'p1','Sneasler',null,{t:'dis',mv:'fakeout'}),'skip');
const E=patterns([{g:F('ff'),my:'p1',early:true,goals:[{key:'a',name:'a',st:'yes'}]}]),s=E.mine.find(q=>q.no===n('Sneasler'));assert.deepEqual([E.all.w,s.brought.w,s.led,s.kos,s.kn,s.mk,E.goals.length,E.leads.length,E.foes.find(q=>q.no===n('Raichu')).brought.n],[1,1,1,0,0,0,0,1,1]);
const G=patterns([{g:F('ff'),my:'p1',early:true}]).mine.find(q=>q.no===n('Garchomp'));assert.equal(G.lost,0);}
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
{const P=patterns([{g:A,my:'p1',goals:[{key:'a',name:'a',st:'yes'}]},{g:B,my:'p1',goals:[{key:'a',name:'a',st:'no'}]},{g:A,my:'p1',goals:[{key:'a',name:'a',st:'skip'}]}]),f=s=>P.foes.find(q=>q.no===n(s));
assert.deepEqual(P.all,{n:3,w:1,l:2});assert.deepEqual(P.goals[0].yes,{n:1,w:0,l:1});assert.deepEqual(P.goals[0].no,{n:1,w:1,l:0});assert.equal(P.goals[0].skip,1);
assert.deepEqual([f('Kingambit').seen.n,f('Kingambit').brought.n,f('Kingambit').led,f('Kingambit').unsure],[3,2,0,1]);assert.deepEqual(f('Armarouge').brought,{n:2,w:0,l:2});assert.equal(f('Raichu').brought.n,0);assert.equal(f('Staraptor').kos,2);assert.deepEqual(f('Staraptor').how,{mega:2});
assert.equal(P.leads[0].n,2);assert.deepEqual(P.leads[0].mons.sort(),['Regidrago','Staraptor']);assert.equal(P.fours.length,1);assert.equal(P.fours[0].n,2);assert.equal(P.mine.find(q=>q.no===n('Garchomp')).kos,1);assert.equal(P.special.find(q=>q.to==='Staraptor-Mega').l,2);assert.equal(P.sets,1);
// Move data: two copies of game 1 (Basculegion: Liquidation 75 then 32) and game 2 (Garchomp's Earthquake: 100 and 71)
const L=P.mine.find(q=>q.no===n('Basculegion')).moves.liquidation;assert.deepEqual([L.used,L.games,L.hits,L.dmg,L.kos,L.stopped],[4,2,4,214,4,0]);
const E=P.mine.find(q=>q.no===n('Garchomp'));assert.deepEqual([E.moves.earthquake.hits,E.moves.earthquake.dmg,E.moves.earthquake.kos,E.dealt,E.taken],[2,171,1,171,100]);assert.deepEqual([E.moves.swordsdance.used,E.moves.swordsdance.hits],[1,0]);
const F=P.mine.find(q=>q.no===n('Sneasler'));assert.deepEqual([F.moves.fakeout.stopped,F.moves.fakeout.hits,F.taken],[1,0,63]);assert.equal(f('Blaziken').moves.closecombat.dmg,60);assert.equal(f('Armarouge').moves.expandingforce.kos,4)}
// A Champions game typed in by hand
{const F=(o={})=>fromForm({date:5,res:'w',name:'Foe',me:{six:['garchomp','sneasler','incineroar','charizard','rillaboom','primarina'],four:['sneasler','charizard','garchomp',null],mega:'charizardmegay',d:{sneasler:{ko:2,out:true,mv:['fakeout']}}},them:{six:['kingambit','raichu','heatran','pelipper','basculegionf','sneasler'],four:['raichu','heatran',null,'kingambit'],mega:'',d:{}},...o},no),H=F();
assert.equal(H.winner,'p1');assert.equal(H.known,true);assert.deepEqual(H.sides.p1.special,[{kind:'mega',i:3,t:0,to:'charizardmegay'}]);assert.deepEqual(H.sides.p2.mons.filter(m=>m.lead).map(m=>m.species),['raichu','heatran']);
is(j(H,'p1','Sneasler',null,{t:'kos',n:2}),'yes',/2 KOs/);is(j(H,'p1','Sneasler',null,{t:'kos',n:3}),'no');is(j(H,'p1','Garchomp',null,{t:'kos',n:1}),'no',/No KOs/);is(j(H,'p1','Primarina',null,{t:'sup',mv:'icywind'}),'skip',/never came in/);is(j(H,'p1','Sneasler',null,{t:'dis',mv:'fakeout'}),'ask');is(j(H,'p1','Sneasler',null,{t:'set',mv:'swordsdance'}),'no',/didn't mark/);is(j(H,'p1','Garchomp',null,{t:'set',mv:'swordsdance'}),'ask');is(j(H,'p1','Sneasler','Pelipper',{t:'live',n:1}),'skip',/never came in/);
const U=F({me:{...{six:['garchomp','sneasler','incineroar','charizard'],four:['sneasler','charizard',null,null],mega:'',d:{}}}});assert.equal(U.known,false);is(j(U,'p1','Sneasler',null,{t:'kos',n:1}),'ask');
const P=patterns([{g:H,my:'p1'},{g:U,my:'p1'},{g:B,my:'p1'}]),S=P.mine.find(q=>q.no===n('Sneasler'));assert.deepEqual([S.brought.n,S.dk,S.kn,S.mk,S.kos,S.lost],[3,1,2,2,2,1]);assert.deepEqual([S.moves.fakeout.games,S.moves.fakeout.used,S.moves.fakeout.name],[2,1,'Fake Out']);assert.equal(P.foes.find(q=>q.no===n('Kingambit')).brought.n>=2,true);}
// Damage entered by hand
{const me={six:['garchomp','sneasler','incineroar','charizard'],four:['sneasler','garchomp',null,null],mega:'',d:{sneasler:{ko:1,out:false,mv:['closecombat'],hits:[{m:'closecombat',p:100,to:'kingambit'},{m:'closecombat',p:62,to:'raichu'}]}}},th={six:['kingambit','raichu','heatran','pelipper'],four:['raichu','kingambit',null,null],mega:'',d:{kingambit:{ko:0,out:true,mv:['ironhead'],hits:[{m:'ironhead',p:40,to:'sneasler'}]}}},H=fromForm({date:1,res:'w',name:'',me,them:th},no);
is(j(H,'p1','Sneasler','Kingambit',{t:'ko',mv:'closecombat',n:1}),'yes',/100%/);is(j(H,'p1','Sneasler','Raichu',{t:'ko',mv:'',n:1}),'no',/62%/);is(j(H,'p1','Sneasler','Kingambit',{t:'live',mv:'',n:1}),'yes',/40%/);is(j(H,'p1','Sneasler','Raichu',{t:'live',mv:'',n:1}),'ask');
for(const[f,g,r]of[['Raichu',{t:'ko',mv:'',n:1,pw:'ragefist*2'},'ask'],['Kingambit',{t:'ko',mv:'closecombat',n:1,pw:'ragefist*2'},'yes'],['Kingambit',{t:'live',mv:'',n:1,pw:'lastrespects*1'},'ask']])is(j(H,'p1','Sneasler',f,g),r);
const P=patterns([{g:H,my:'p1'}]),S=P.mine.find(q=>q.no===n('Sneasler')),G=P.mine.find(q=>q.no===n('Garchomp')),K=P.foes.find(q=>q.no===n('Kingambit'));assert.deepEqual([S.dealt,S.dk,S.taken,S.tk,S.moves.closecombat.hits,S.moves.closecombat.dmg],[162,1,40,1,2,162]);assert.deepEqual([G.dealt,G.dk],[0,1]);assert.deepEqual([K.dealt,K.taken],[40,100]);}
console.log('replay reader: all checks passed');
