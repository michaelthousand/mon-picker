// Works out what a board is worth: turns one snapshot from timeline() into a few numbers, each one p1 minus p2.
// env: C the damage engine, set(species) the common set {n, sp, ab, it, mv} or null. Only uses what had been shown by that turn, plus common sets.
import{idOf}from'./replay.js';
const GEN={Normal:['Double-Edge','Hyper Voice'],Fire:['Flare Blitz','Flamethrower'],Water:['Liquidation','Surf'],Electric:['Wild Charge','Thunderbolt'],Grass:['Wood Hammer','Energy Ball'],Ice:['Icicle Crash','Ice Beam'],Fighting:['Close Combat','Aura Sphere'],Poison:['Poison Jab','Sludge Bomb'],Ground:['Earthquake','Earth Power'],Flying:['Brave Bird','Air Slash'],Psychic:['Zen Headbutt','Psychic'],Bug:['Leech Life','Bug Buzz'],Rock:['Rock Slide','Power Gem'],Ghost:['Shadow Claw','Shadow Ball'],Dragon:['Dragon Claw','Dragon Pulse'],Dark:['Crunch','Dark Pulse'],Steel:['Iron Head','Flash Cannon'],Fairy:['Play Rough','Moonblast']};
const WX={sun:'Sun',rain:'Rain',sand:'Sand',snow:'Snow'},TER={electric:'Electric',grassy:'Grassy',psychic:'Psychic',misty:'Misty'},ST=['hp','atk','def','spa','spd','spe'],mult=n=>n>=0?(2+n)/2:2/(2-n);
// Moves that go straight through a Substitute
export const SOUND=/^(alluringvoice|boomburst|bugbuzz|chatter|clangingscales|clangoroussoulblaze|disarmingvoice|echoedvoice|eeriespell|grasswhistle|growl|hypervoice|metalsound|nobleroar|overdrive|partingshot|perishsong|psychicnoise|relicsong|roar|round|screech|sing|snarl|snore|sparklingaria|supersonic|torchsong|uproar)$/;
export const pierces=(a,n)=>SOUND.test(idOf(n))||a?.p.ability==='Infiltrator';
// Dragon Darts hits each foe once, and only puts both hits on one when the other can't be hurt by it. TWO is the name to ask for both hits.
export const darts=n=>idOf(n)==='dragondarts',TWO='Dragon Darts 2';
// How much is left on each Substitute, going by average damage from what has hit it
export function wear(g,s,side){for(const k of['p1','p2'])s[k].mons.forEach((d,i)=>{if(!d.sub||!d.subh?.length)return;for(const[f,j,n]of d.subh){const E=side(f),q=s[f].mons[j],a=E.mon(q.mega||g.sides[f].mons[j].species,!q.gone,q.b),y=side(k).mon(d.mega||g.sides[k].mons[i].species,!d.gone,d.b),h=a&&y&&E.roll(a,y,n,E.field(s,s[k]));d.sub=Math.max(2,d.sub-Math.round(50*((h?.lo||0)+(h?.hi||0))))}d.subh=[]})}
export function maker(env){const{C}=env,G=C.Generations.get(0),K=new Map,DM=new Map;
  // Species with two Megas share one common set. When it turned into the rarer one, lean that set toward what that form does.
  const SM=new Map,setOf=nm=>{const name=G.species.get(idOf(nm))?.name||nm;if(SM.has(name))return SM.get(name);let u=env.set(name);const form=name.match(/-Mega(?:-([XYZ]))?$/),st=form&&(u?.it||[]).filter(q=>/ite( [XYZ])?$/.test(q[0])&&q[0]!=='Eviolite'),end=n=>n.match(/ ([XYZ])$/)?.[1]||'',sp=form&&G.species.get(idOf(name));
    if(st?.length&&sp&&end(st[0][0])!==(form[1]||'')){const ph=sp.baseStats.atk>=sp.baseStats.spa,i=ph?1:3,has=st.find(q=>end(q[0])===(form[1]||'')),sh=Math.max(.05,(has?.[1]||0)/100),want=ph?'Physical':'Special',
      mv=(u.mv||[]).map(([n,v])=>{const m=move(n);return[n,!m||/^(fakeout|feint)$/.test(idOf(n))?v:Math.round(10*(m.category===want?Math.min(90,v/sh):v*.15))/10]}).sort((a,b)=>b[1]-a[1]),k=(u.spr||[]).find(q=>q[0][i]>=20&&!q[0][4-i]);
      u={...u,n:ph?'Jolly':'Timid',sp:k?k[0]:ph?[2,32,0,0,0,32]:[2,0,0,32,0,32],it:has?[has]:u.it,mv}}SM.set(name,u);return u};
  // A Pokemon with its common set. Without one: full Speed and its better attacking stat, and plain moves of its own types.
  const mon=(name,item,b)=>{const key=`${env.tag||''}${name}|${item}|${ST.map(s=>b[s]||0)}`;if(K.has(key))return K.get(key);const sp=G.species.get(idOf(name));let v=null;
    if(sp){const u=setOf(name),B=sp.baseStats,ph=B.atk>=B.spa,evs=u?Object.fromEntries(ST.map((s,i)=>[s,u.sp[i]])):{hp:2,[ph?'atk':'spa']:32,spe:32},it=item?(u?.it?.[0]?.[0]||''):'',mega=/-Mega/.test(sp.name);
      const p=new C.Pokemon(G,sp.name,{level:50,nature:u?.n||(ph?'Jolly':'Timid'),evs,ability:mega?undefined:u?.ab||undefined,item:it&&G.items.get(idOf(it))&&!/ite( [XYZ])?$/.test(it)?it:undefined,boosts:{atk:b.atk||0,def:b.def||0,spa:b.spa||0,spd:b.spd||0}});
      v={p,key,hp:p.maxHP(),spe:p.rawStats.spe*mult(b.spe||0),types:sp.types,ph,mv:u?(u.mv||[]).filter(q=>q[1]>=30).map(q=>q[0]):(env.seen?.(name)||[]),sash:item?(u?.it?.find(q=>q[0]==='Focus Sash')?.[1]||0)/100:0,band:u?.it?.[0]?.[0]==='Choice Scarf'?1.5:1,unb:p.ability==='Unburden'?2:1}}
    K.set(key,v);return v};
  const move=n=>{const k='m:'+n;if(!K.has(k)){const m=G.moves.get(idOf(n));K.set(k,n===TWO?new C.Move(G,'Dragon Darts'):darts(n)?new C.Move(G,m.name,{overrides:{multihit:1}}):m&&idOf(n)==='beatup'?new C.Move(G,m.name,{hits:4,overrides:{basePower:15,multihit:4}}):m&&m.category!=='Status'&&(m.basePower>0||m.bp>0||m.basePower===undefined)?new C.Move(G,m.name):null)}return K.get(k)};
  const fields=new Map,field=(f,ds)=>{const k=[f.wx,f.ter,ds?.ref>0,ds?.ls>0,ds?.veil>0].join();if(!fields.has(k))fields.set(k,Object.assign(new C.Field({gameType:'Doubles',weather:WX[f.wx],terrain:TER[f.ter],defenderSide:{isReflect:ds?.ref>0,isLightScreen:ds?.ls>0,isAuroraVeil:ds?.veil>0}}),{k}));return fields.get(k)};
  // Average damage of its best move, as a share of the target's full HP
  const best=(a,d,shown,F,solo)=>{const L=[...new Set([...shown,...a.mv])].map(n=>solo&&darts(n)?TWO:n),k=`${a.key}>${d.key}>${L}>${F.k}`;if(DM.has(k))return DM.get(k);let M=L.map(move).filter(Boolean);if(!M.length)M=a.types.map(t=>move(GEN[t]?.[a.ph?0:1]||'')).filter(Boolean);
    let x=0;for(const m of M){try{const[lo,hi]=C.calculate(G,a.p,d.p,m,F).range(),c=/^(fakeout|firstimpression|focuspunch)$/.test(idOf(m.name))?.4:1;x=Math.max(x,c*(lo+hi)/2/d.hp*(m.accuracy&&m.accuracy<100?m.accuracy/100:1))}catch{}}DM.set(k,x);return x};
  // One move's range, as shares of the target's full HP
  const roll=(a,d,n,F)=>{const m=move(n);if(!m)return null;const k=`r${a.key}>${d.key}>${n}>${F.k}`;if(DM.has(k))return DM.get(k);let v=null;try{const[lo,hi]=C.calculate(G,a.p,d.p,m,F).range();v={lo:lo/d.hp,hi:hi/d.hp,pri:m.priority||0,type:m.type}}catch{}DM.set(k,v);return v};
  // How hard Dragon Darts hits d when these others are out beside it
  const dart=(a,d,F,rest)=>roll(a,d,rest.some(z=>roll(a,z,'Dragon Darts',F)?.hi>0)?'Dragon Darts':TWO,F);
  // What one Pokemon could do to each of the two across from it: its best move, its best priority move, its best spread move, and Fake Out if it's fresh
  const acc=(n,a,d,wx)=>{const id=idOf(n),x=a?.p.ability;if(x==='No Guard'||d?.p.ability==='No Guard'||/^(rain|Rain)$/.test(wx)&&/^(thunder|hurricane|bleakwindstorm|wildboltstorm|sandsearstorm)$/.test(id)||/^(snow|Snow)$/.test(wx)&&id==='blizzard')return 1;const v=env.acc?env.acc(id):1;return Math.min(1,v*(x==='Compound Eyes'?1.3:x==='Hustle'&&v<1&&move(n)?.category==='Physical'?.8:1))},plans=(a,Y,shown,F,ter,fresh)=>{const L=[...new Set([...shown,...a.mv])].filter(move),N=L.length?L:a.types.map(t=>GEN[t]?.[a.ph?0:1]).filter(Boolean),out=[];
    const val=(n,y)=>{let q=darts(n)?dart(a,y.c,F,Y.filter(z=>z!==y).map(z=>z.c)):roll(a,y.c,n,F);if(q&&y.sub>0&&!pierces(a,n))q={...q,lo:Math.min(q.lo,y.sub/100),hi:Math.min(q.hi,y.sub/100)};return q?{...q,ac:acc(n,a,y.c,F.weather)}:null},bestOf=(ns,y)=>{let b=null;for(const n of ns){const q=val(n,y);if(q&&q.hi>0&&(!b||(q.lo+q.hi)*q.ac>(b.lo+b.hi)*b.ac))b={...q,n}}return b};
    const pri=n=>move(n).priority+(idOf(n)==='grassyglide'&&ter==='grassy'?1:0)-(idOf(n)==='grassyglide'&&move(n).priority>0?1:0),two=Y.length>1,plain=N.filter(n=>!/^(fakeout|firstimpression|focuspunch|futuresight|doomdesire)$/.test(idOf(n))),up=ter==='psychic'?[]:plain.filter(n=>pri(n)>0),wide=plain.filter(n=>(darts(n)||/^allAdjacent/.test(move(n).target))&&!/^(explosion|selfdestruct|mistyexplosion)$/.test(idOf(n)));
    Y.forEach((y,j)=>{const b=bestOf(plain.filter(n=>pri(n)<=0&&!(two&&darts(n))),y),p=bestOf(up,y);if(b)out.push({pr:pri(b.n),n:b.n,h:[[j,b.lo,b.hi,b.ac]]});if(p)out.push({pr:pri(p.n),n:p.n,h:[[j,p.lo,p.hi,p.ac]],suck:/^(suckerpunch|thunderclap)$/.test(idOf(p.n))});
      if(fresh&&ter!=='psychic'&&N.some(n=>idOf(n)==='fakeout')&&!y.c.types.includes('Ghost')){const q=val('Fake Out',y);if(q)out.push({pr:3,h:[[j,q.lo,q.hi,1]],fl:true})}});
    if(Y.length>1){let b=null;for(const n of wide){const h=Y.map((y,j)=>{const q=val(n,y);return[j,q?.lo||0,q?.hi||0,q?.ac||1]}),v=h.reduce((x,q)=>x+Math.min(1,q[2])*q[3],0);if(!b||v>b.v)b={v,h,n,pr:pri(n)}}if(b)out.push(b)}return out.length?out:[{pr:0,h:[]}]};
  return{mon,best,field,roll,dart,move,plans,setOf,acc}}
// Fitted on 3,654 public Reg M-D ladder games (December 2026), then checked on games it hadn't seen: right about 70% of the time overall, and its percentages held up at every level.
// th and tk come from tempo(): the HP and KOs the next turn should bring. The second set grows as Pokemon faint.
const W={hp:.524,alive:.42,ratio:.149,out:.421,status:.818,boost:.099,tail:.261,slow:.697,match:.542,th:.106,tk:.061},LATE={match:.971,boost:.255,th:.226,tk:.503,alive:.787,hp:.308};
export const SAYS='On thousands of ladder games it hadn\'t seen, the side it gave 80% or more won about 90% of the time. It can\'t see plans, reads or unusual sets.';
export function features(g,s,E0){const Ek=k=>E0.side?.[k]||E0;wear(g,s,Ek);const side=k=>{const E=Ek(k);const a=s[k],M=a.mons.map((m,i)=>({...m,i,name:m.mega||g.sides[k].mons[i].species,act:a.act.includes(i)})).filter(m=>m.seen),up=M.filter(m=>!m.ko),un=Math.max(0,a.size-M.length);
      up.forEach(m=>m.c=E.mon(m.name,!m.gone,m.act?m.b:{}));return{k,E,a,up,un,act:up.filter(m=>m.act&&m.c),n:up.length+un,hp:up.reduce((q,m)=>q+(m.hp+(m.sub||0))/100,0)+un}},A=side('p1'),B=side('p2');
  const hit=(x,y,X,Y)=>Math.min(1,X.E.best(x.c,y.c,x.mv,X.E.field(s,Y.a))*(x.st==='brn'&&x.c.ph?.5:1)/Math.max(.05,y.hp/100));
  const match=(X,Y)=>{let t=0,n=0;for(const x of X.up)for(const y of Y.up)if(x.c&&y.c){t+=hit(x,y,X,Y);n++}return n?t/n:.5};
  const V={slp:1,frz:1,par:.5,brn:.4,tox:.4,psn:.25},stat=S=>S.up.reduce((q,m)=>q+(V[m.st]||0),0),bst=S=>S.act.reduce((q,m)=>q+Math.max(-3,Math.min(4,(m.c.ph?m.b.atk||0:m.b.spa||0)+.5*((m.b.def||0)+(m.b.spd||0))+.5*(m.b.spe||0))),0),avg=S=>S.up.reduce((q,m)=>q+(m.c?.spe||120),0)/(S.up.length||1);
  const[th,tk]=E0.quick?[0,0]:tempo(s,A,B,A.E,B.E);
  return{th,tk,hp:A.hp-B.hp,alive:A.n-B.n,ratio:(A.hp-B.hp)/(A.hp+B.hp||1),out:A.act.length-B.act.length,status:stat(B)-stat(A),boost:bst(A)-bst(B),tail:(Math.min(3,A.a.tail)-Math.min(3,B.a.tail))/3,slow:s.tr?Math.max(-1,Math.min(1,(avg(B)-avg(A))/60)):0,match:match(A,B)-match(B,A),left:A.n+B.n}}
// Plays out the next turn. Each side mixes its options (targets, priority, spread moves, Fake Out) as well as it can against the other's,
// and anyone KOed first doesn't get to move. Letting both sides Protect as well was tried: it predicted winners slightly worse. Gives how much more HP and how many more KOs p1 can expect.
export function tempo(s,A,B,EA,EB){if(!A.act.length||!B.act.length)return[0,0];const all=[...A.act,...B.act],na=A.act.length,sp=all.map((m,i)=>m.c.spe*((i<na?A:B).a.tail?2:1)*(m.st==='par'?.5:1)*(m.gone?m.c.unb:m.c.band)),tr=s.tr>0;
  const pl=(X,Y,E,Ys)=>X.act.map(x=>E.plans(x.c,Y.act,x.mv,E.field(s,Ys),s.ter,x.first===s.t+1)),PA=pl(A,B,EA,B.a),PB=pl(B,A,EB,A.a),mix=P=>P.length>1?P[0].flatMap(a=>P[1].map(b=>[a,b])):P[0].map(a=>[a]),MA=mix(PA),MB=mix(PB),n=all.length,brn=all.map(m=>m.st==='brn'&&m.c.ph?.55:1),still=all.map(m=>m.st==='slp'?.35:m.st==='frz'?.25:m.st==='par'?.875:1);
  const run=(a,b)=>{const mv=[...a,...b],o=mv.map((_,i)=>i).sort((x,y)=>mv[y].pr-mv[x].pr||(tr?sp[x]-sp[y]:sp[y]-sp[x])),up=Array(n).fill(1),hp=all.map(m=>m.hp/100),sb=all.map(m=>(m.sub||0)/100),act=still.slice(),moved=Array(n).fill(false);let i0=0;
    for(const i of o){const w=up[i]*act[i];moved[i]=true;if(w<=0)continue;for(const[j,lo,hi,ac]of mv[i].h){const k=i<na?na+j:j,L=lo*brn[i],H=hi*brn[i],p=w*ac*(mv[i].suck&&moved[k]?0:1);if(p<=0||up[k]<=0)continue;if(sb[k]>.01&&!pierces(all[i].c,mv[i].n||'')){sb[k]=Math.max(0,sb[k]-p*(L+H)/2);continue}let ko=H<=hp[k]?0:L>=hp[k]?1:(H-hp[k])/(H-L||1);if(all[k].hp===100)ko*=1-all[k].c.sash;up[k]*=1-p*ko;hp[k]=Math.max(.01,hp[k]-p*(1-ko)*Math.min(hp[k],(L+H)/2));if(mv[i].fl&&!moved[k])act[k]*=1-p}}
    let h=0,k=0;for(let i=0;i<n;i++){const s0=i<na?-1:1,left=up[i]*(hp[i]+sb[i]);h+=s0*((all[i].hp+(all[i].sub||0))/100-left);k+=s0*(1-up[i])}return[h,k]};
  // Both sides keep answering each other's average play until it settles
  const T=MA.map(a=>MB.map(b=>run(a,b))),V=T.map(r=>r.map(q=>q[0]+q[1])),ca=MA.map(()=>0),cb=MB.map(()=>0),sa=MA.map(()=>0),sb=MB.map(()=>0),R=150;let i=0,j=0;for(let t=0;t<R;t++){ca[i]++;cb[j]++;for(let x=0;x<sa.length;x++)sa[x]+=V[x][j];for(let y=0;y<sb.length;y++)sb[y]+=V[i][y];i=sa.indexOf(Math.max(...sa));j=sb.indexOf(Math.min(...sb))}
  let h=0,k=0;ca.forEach((p,x)=>p&&cb.forEach((q,y)=>{if(q){h+=p*q*T[x][y][0];k+=p*q*T[x][y][1]}}));return[h/R/R,k/R/R]}
// p1's chance to win from here
// full: both sides get to send in a replacement, for boards we've changed by hand
export function chance(g,s,E,full){const f=features(g,s,E),u=(8-f.left)/6;let z=0;if(full)f.out=Math.min(2,(f.left+f.alive)/2)-Math.min(2,(f.left-f.alive)/2);for(const k in W)z+=W[k]*f[k];for(const k in LATE)z+=LATE[k]*f[k]*u;return 1/(1+Math.exp(-z))}
// Common sets by any form's name. A Mega uses its base form's nature, points and moves.
// Moves seen in the sample games, for Pokemon without a common set
export const seenFrom=L=>n=>{const k=n.replace(/-Mega.*$/,'');return L[idOf(k)]||L[idOf(k.split('-')[0])]};
export const setsFrom=sets=>n=>sets[idOf(n)]||sets[idOf(n.replace(/-Mega.*$/,''))]||null;
