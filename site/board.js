// Works out what a board is worth: turns one snapshot from timeline() into a few numbers, each one p1 minus p2.
// env: C the damage engine, set(species) the common set {n, sp, ab, it, mv} or null. Only uses what had been shown by that turn, plus common sets.
import{idOf}from'./replay.js';
const GEN={Normal:['Double-Edge','Hyper Voice'],Fire:['Flare Blitz','Flamethrower'],Water:['Liquidation','Surf'],Electric:['Wild Charge','Thunderbolt'],Grass:['Wood Hammer','Energy Ball'],Ice:['Icicle Crash','Ice Beam'],Fighting:['Close Combat','Aura Sphere'],Poison:['Poison Jab','Sludge Bomb'],Ground:['Earthquake','Earth Power'],Flying:['Brave Bird','Air Slash'],Psychic:['Zen Headbutt','Psychic'],Bug:['Leech Life','Bug Buzz'],Rock:['Rock Slide','Power Gem'],Ghost:['Shadow Claw','Shadow Ball'],Dragon:['Dragon Claw','Dragon Pulse'],Dark:['Crunch','Dark Pulse'],Steel:['Iron Head','Flash Cannon'],Fairy:['Play Rough','Moonblast']};
const WX={sun:'Sun',rain:'Rain',sand:'Sand',snow:'Snow'},TER={electric:'Electric',grassy:'Grassy',psychic:'Psychic',misty:'Misty'},ST=['hp','atk','def','spa','spd','spe'],mult=n=>n>=0?(2+n)/2:2/(2-n);
export function maker(env){const{C}=env,G=C.Generations.get(0),K=new Map,DM=new Map;
  // A Pokemon with its common set. Without one: full Speed and its better attacking stat, and plain moves of its own types.
  const mon=(name,item,b)=>{const key=`${name}|${item}|${ST.map(s=>b[s]||0)}`;if(K.has(key))return K.get(key);const sp=G.species.get(idOf(name));let v=null;
    if(sp){const u=env.set(name),B=sp.baseStats,ph=B.atk>=B.spa,evs=u?Object.fromEntries(ST.map((s,i)=>[s,u.sp[i]])):{hp:2,[ph?'atk':'spa']:32,spe:32},it=item?(u?.it?.[0]?.[0]||''):'',mega=/-Mega/.test(sp.name);
      const p=new C.Pokemon(G,sp.name,{level:50,nature:u?.n||(ph?'Jolly':'Timid'),evs,ability:mega?undefined:u?.ab||undefined,item:it&&G.items.get(idOf(it))&&!/ite( [XYZ])?$/.test(it)?it:undefined,boosts:{atk:b.atk||0,def:b.def||0,spa:b.spa||0,spd:b.spd||0}});
      v={p,key,hp:p.maxHP(),spe:p.rawStats.spe*mult(b.spe||0),types:sp.types,ph,mv:(u?.mv||[]).filter(q=>q[1]>=30).map(q=>q[0])}}
    K.set(key,v);return v};
  const move=n=>{const k='m:'+n;if(!K.has(k)){const m=G.moves.get(idOf(n));K.set(k,m&&m.category!=='Status'&&(m.basePower>0||m.bp>0||m.basePower===undefined)?new C.Move(G,m.name):null)}return K.get(k)};
  const fields=new Map,field=(f,ds)=>{const k=[f.wx,f.ter,ds?.ref>0,ds?.ls>0,ds?.veil>0].join();if(!fields.has(k))fields.set(k,Object.assign(new C.Field({gameType:'Doubles',weather:WX[f.wx],terrain:TER[f.ter],defenderSide:{isReflect:ds?.ref>0,isLightScreen:ds?.ls>0,isAuroraVeil:ds?.veil>0}}),{k}));return fields.get(k)};
  // Average damage of its best move, as a share of the target's full HP
  const best=(a,d,shown,F)=>{const L=[...new Set([...shown,...a.mv])],k=`${a.key}>${d.key}>${L}>${F.k}`;if(DM.has(k))return DM.get(k);let M=L.map(move).filter(Boolean);if(!M.length)M=a.types.map(t=>move(GEN[t]?.[a.ph?0:1]||'')).filter(Boolean);
    let x=0;for(const m of M){try{const[lo,hi]=C.calculate(G,a.p,d.p,m,F).range(),c=/^(fakeout|firstimpression|focuspunch)$/.test(idOf(m.name))?.4:1;x=Math.max(x,c*(lo+hi)/2/d.hp*(m.accuracy&&m.accuracy<100?m.accuracy/100:1))}catch{}}DM.set(k,x);return x};
  // One move's range, as shares of the target's full HP
  const roll=(a,d,n,F)=>{const m=move(n);if(!m)return null;const k=`r${a.key}>${d.key}>${n}>${F.k}`;if(DM.has(k))return DM.get(k);let v=null;try{const[lo,hi]=C.calculate(G,a.p,d.p,m,F).range();v={lo:lo/d.hp,hi:hi/d.hp,pri:m.priority||0,type:m.type}}catch{}DM.set(k,v);return v};
  return{mon,best,field,roll,move}}
// Fitted on 3,654 public Reg M-D ladder games (December 2026), then checked on games it hadn't seen: right about 70% of the time overall, and its percentages held up at every level.
// Things that decide little (who moves first, whether the Mega is used) were tried and left out. The second set grows as Pokemon faint.
const W={hp:.509,alive:.649,ratio:.628,out:1.098,status:.873,boost:.108,tail:.431,slow:.822,press:.409,match:.187},LATE={press:-.11,match:1.725,slow:.197,boost:.257};
export const SAYS='On thousands of ladder games it hadn\'t seen, the side it gave 80% or more won about 90% of the time. It can\'t see plans, reads or unusual sets.';
export function features(g,s,E){const side=k=>{const a=s[k],M=a.mons.map((m,i)=>({...m,i,name:m.mega||g.sides[k].mons[i].species,act:a.act.includes(i)})).filter(m=>m.seen),up=M.filter(m=>!m.ko),un=Math.max(0,a.size-M.length);
      up.forEach(m=>m.c=E.mon(m.name,!m.gone,m.act?m.b:{}));return{k,a,up,un,act:up.filter(m=>m.act&&m.c),n:up.length+un,hp:up.reduce((q,m)=>q+m.hp/100,0)+un}},A=side('p1'),B=side('p2');
  const hit=(x,y,Y)=>Math.min(1,E.best(x.c,y.c,x.mv,E.field(s,Y.a))*(x.st==='brn'&&x.c.ph?.5:1)/Math.max(.05,y.hp/100));
  // For each of their Pokemon that's out: how close our best single hit gets to a KO
  const press=(X,Y)=>Y.act.reduce((p,y)=>p+Math.max(0,...X.act.map(x=>hit(x,y,Y))),0),match=(X,Y)=>{let t=0,n=0;for(const x of X.up)for(const y of Y.up)if(x.c&&y.c){t+=hit(x,y,Y);n++}return n?t/n:.5};
  const V={slp:1,frz:1,par:.5,brn:.4,tox:.4,psn:.25},stat=S=>S.up.reduce((q,m)=>q+(V[m.st]||0),0),bst=S=>S.act.reduce((q,m)=>q+Math.max(-3,Math.min(4,(m.c.ph?m.b.atk||0:m.b.spa||0)+.5*((m.b.def||0)+(m.b.spd||0))+.5*(m.b.spe||0))),0),avg=S=>S.up.reduce((q,m)=>q+(m.c?.spe||120),0)/(S.up.length||1);
  return{hp:A.hp-B.hp,alive:A.n-B.n,ratio:(A.hp-B.hp)/(A.hp+B.hp||1),out:A.act.length-B.act.length,status:stat(B)-stat(A),boost:bst(A)-bst(B),tail:(Math.min(3,A.a.tail)-Math.min(3,B.a.tail))/3,slow:s.tr?Math.max(-1,Math.min(1,(avg(B)-avg(A))/60)):0,press:press(A,B)-press(B,A),match:match(A,B)-match(B,A),left:A.n+B.n}}
// p1's chance to win from here
// full: both sides get to send in a replacement, for boards we've changed by hand
export function chance(g,s,E,full){const f=features(g,s,E),u=(8-f.left)/6;let z=0;if(full)f.out=Math.min(2,(f.left+f.alive)/2)-Math.min(2,(f.left-f.alive)/2);for(const k in W)z+=W[k]*f[k];for(const k in LATE)z+=LATE[k]*f[k]*u;return 1/(1+Math.exp(-z))}
// Common sets by any form's name. A Mega uses its base form's nature, points and moves.
export const setsFrom=sets=>n=>sets[idOf(n)]||sets[idOf(n.replace(/-Mega.*$/,''))]||null;
