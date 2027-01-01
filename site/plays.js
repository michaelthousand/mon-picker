// Safest plays: lays out what each side could do on a turn, plays every pairing out, and scores the boards that come out of it.
// Their likely choices come from a model of what ladder players really did in the same kind of spot (see LIKE).
import{idOf,other,acted}from'./replay.js';export{acted};import{chance,pierces,wear,darts,orders}from'./board.js';
export const GUARD=/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct)$/;
const SKIP=/^(focuspunch|futuresight|doomdesire|meteorbeam|skyattack|fly|dig|dive|bounce|phantomforce|shadowforce|counter|mirrorcoat|metalburst|comeuppance|finalgambit|lastresort|belch|dreameater|steelroller|fling)$/;
const BOOST={swordsdance:{atk:2},nastyplot:{spa:2},dragondance:{atk:1,spe:1},calmmind:{spa:1,spd:1},bulkup:{atk:1,def:1},quiverdance:{spa:1,spd:1,spe:1},irondefense:{def:2},amnesia:{spd:2},agility:{spe:2},cosmicpower:{def:1,spd:1}};
const DROP={closecombat:{def:-1,spd:-1},superpower:{atk:-1,def:-1},dracometeor:{spa:-2},overheat:{spa:-2},leafstorm:{spa:-2},fleurcannon:{spa:-2},makeitrain:{spa:-1},armorcannon:{def:-1,spd:-1},headlongrush:{def:-1,spd:-1},hammerarm:{spe:-1},icehammer:{spe:-1}},SLOW=/^(electroweb|icywind|bulldoze|rocktomb|mudshot|lowsweep)$/;
const FX={tailwind:'tail',trickroom:'tr',followme:'redir',ragepowder:'redir',wideguard:'wide',reflect:'ref',lightscreen:'ls',auroraveil:'veil',helpinghand:'help',spore:'slp',sleeppowder:'slp',hypnosis:'slp',willowisp:'brn',thunderwave:'par'},PRI={followme:2,ragepowder:2,wideguard:3,helpinghand:5,trickroom:-7};
const kind=id=>GUARD.test(id)?'guard':BOOST[id]?'boost':FX[id]||'';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// env: side(k) that side's evaluator, S the scorer, moves(k,i) for a side whose moves are fully known, or null
export function table(g,s0,env){const nameOf=(b,k,i)=>b[k].mons[i].mega||g.sides[k].mons[i].species,cache=new Map;
  const who=(b,k,i)=>{const m=b[k].mons[i];return env.side(k).mon(nameOf(b,k,i),!m.gone,m.b)};
  const speed=(b,k,i)=>{const m=b[k].mons[i],c=who(b,k,i);return c?c.spe*(b[k].tail?2:1)*(m.st==='par'?.5:1)*(m.gone?c.unb:c.band):0};
  const hitOf=(b,k,i,n,y,L)=>{const E=env.side(k),a=who(b,k,i),f=other(k),d=who(b,f,y);if(!a||!d)return null;const q=E.on(a,d,n,E.field(b,b[f]),(L||b[f].act).filter(z=>z!==y&&!b[f].mons[z].inn).map(z=>who(b,f,z)).filter(Boolean),b[k].act.some(z=>z!==i&&!b[k].mons[z].inn));if(!q)return null;const m=b[k].mons[i],x=m.st==='brn'&&a.ph?.5:1;return{lo:q.lo*x,hi:q.hi*x}};
  // Its Substitute takes this instead
  const held=(b,k,i,n,y)=>b[other(k)].mons[y].sub>0&&!pierces(who(b,k,i),n);
  const pri=(b,k,i,n)=>{const id=idOf(n),m=env.side(k).move(n);if(PRI[id]!==undefined)return PRI[id];if(GUARD.test(id))return 4;if(m)return id==='grassyglide'?b.ter==='grassy'?1:0:m.priority||0;return who(b,k,i)?.p.ability==='Prankster'?1:0};
  // Everything one Pokemon could reasonably do: moves it has shown, and common ones until all four are known
  const moveset=(b,k,i)=>{const full=env.moves(k,i),m=b[k].mons[i];if(full)return full.map(n=>[n,1]);const shown=m.mv.map(n=>[n,1]);if(shown.length>=4)return shown;let gd=shown.some(([n])=>GUARD.test(idOf(n)));return[...shown,...env.usage(nameOf(b,k,i)).filter(([n,u])=>u>=.15&&!m.mv.includes(n)&&!(GUARD.test(idOf(n))&&(gd||(gd=true,false))))]};
  const options=(b,k,i)=>{const m=b[k].mons[i],f=other(k),O=[],E=env.side(k),foes=b[f].act,fresh=m.first===b.t+1;if(!who(b,k,i))return O;if(m.inn)return[{i,n:'Inside Dondozo',id:'pass',u:1,t:'oth',pr:0}];const open=foes.filter(y=>!b[f].mons[y].inn).length;
    const only=b===s0&&env.lock?.(k,i);for(const[n,u]of moveset(b,k,i)){const id=idOf(n);if(only&&id!==only)continue;if(SKIP.test(id)||id==='electroshot'&&b.wx!=='rain'||/^solar/.test(id)&&b.wx!=='sun'||id==='auroraveil'&&b.wx!=='snow'||(id==='fakeout'||id==='firstimpression')&&!fresh)continue;const kd=kind(id);
      if(id==='substitute'&&(m.sub||m.hp<=25))continue;if(kd==='guard'){if(m.gd!==b.t)O.push({i,n,id,u,t:'guard',pr:4})}
      else if(kd==='tail'){if(!b[k].tail)O.push({i,n,id,u,t:'tail',pr:pri(b,k,i,n)})}
      else if(kd==='ref'||kd==='ls'||kd==='veil'){if(!b[k][kd])O.push({i,n,id,u,t:'scr',sc:kd,pr:pri(b,k,i,n)})}
      else if(kd==='slp'||kd==='brn'||kd==='par'){foes.forEach((y,j)=>{const c=who(b,f,y);if(!b[f].mons[y].inn&&!b[f].mons[y].st&&c&&!held(b,k,i,n,y)&&!(c.types.includes('Grass')&&/powder|spore/.test(id))&&!(kd==='brn'&&c.types.includes('Fire'))&&!(kd==='par'&&c.types.some(t=>t==='Electric'||t==='Ground'))&&!(kd==='slp'&&(b.ter==='electric'||b.ter==='misty')))O.push({i,n,id,u,t:'st',st:kd,at:j,pr:pri(b,k,i,n),ac:E.acc(n,who(b,k,i),c,b.wx)})})}
      else if(kd)O.push({i,n,id,u,t:kd,pr:pri(b,k,i,n)});
      else{const mv=E.move(n);if(!mv){O.push({i,n,id,u,t:'oth',pr:pri(b,k,i,n)});continue}const pr=pri(b,k,i,n),ac=E.acc(n,who(b,k,i),null,b.wx),sk=/^(suckerpunch|thunderclap|upperhand)$/.test(id);if(darts(n)&&open>1){if(foes.some(y=>hitOf(b,k,i,n,y)?.hi>0))O.push({i,n,id,u,t:'atk',wide:true,dd:true,at:-1,pr,ac})}else if(/^allAdjacent/.test(mv.target)&&open>1)O.push({i,n,id,u,t:'atk',wide:true,at:-1,pr,ac,ally:mv.target==='allAdjacent'});else foes.forEach((y,j)=>{if(b[f].mons[y].inn)return;const q=hitOf(b,k,i,n,y);if(q&&q.hi>0)O.push({i,n,id,u,t:'atk',at:j,pr,ac:E.acc(n,who(b,k,i),who(b,f,y),b.wx),sk})})}}
    if(m.cmd)return O;
    b[k].mons.forEach((q,j)=>{if((q.seen||env.mine===k&&s0.known?.[j])&&!q.ko&&!b[k].act.includes(j)&&j!==i)O.push({i,n:'switch',id:'switch',u:1,t:'sw',to:j,pr:6})});
    // Someone they haven't shown yet: whichever of the rest of their six comes in best
    if(env.mine!==k&&b[k].size>b[k].mons.filter(q=>q.seen).length&&b[k].act.length+b[k].mons.filter((q,j)=>q.seen&&!q.ko&&!b[k].act.includes(j)).length<b[k].size){const L=b[k].mons.map((q,j)=>j).filter(j=>!b[k].mons[j].seen&&who(b,k,j)).map(j=>({j,x:takes(b,k,j)})).sort((x,y)=>x.x-y.x);if(L.length)O.push({i,n:'switch',id:'switch',u:1,t:'sw',to:L[0].j,unk:true,pr:6})}return O};
  // How hard the two across from it would hit someone coming in
  const tk=new Map,takes=(b,k,j)=>{const key=b===s0?k+j:'';if(key&&tk.has(key))return tk.get(key);const f=other(k);let a=0;for(const y of b[f].act){let x=0;for(const[n,u]of moveset(b,f,y)){if(u<.3||SKIP.test(idOf(n)))continue;const q=hitOf(b,f,y,n,j);if(q)x=Math.max(x,(q.lo+q.hi)/2)}a+=Math.min(1,x/Math.max(.01,b[k].mons[j].hp/100))}if(key)tk.set(key,a);return a};
  // How likely a player is to pick each of these, from what ladder players did
  const feat=(b,k,i,o)=>{const f=other(k),m=b[k].mons[i],foes=b[f].act;let dang=0,quick=0;for(const y of foes){const c=who(b,f,y);if(!c)continue;let x=0;for(const[n,u]of moveset(b,f,y)){if(u<.3||SKIP.test(idOf(n)))continue;const q=held(b,f,y,n,i)?null:hitOf(b,f,y,n,i);if(q)x=Math.max(x,(q.lo+q.hi)/2)}x=Math.min(1.2,x/Math.max(.01,m.hp/100));dang+=x;if(x>=.95&&(speed(b,f,y)>speed(b,k,i))!==b.tr>0)quick=1}dang=Math.min(1.5,dang);
    const F={use:Math.log(clamp(o.u,.05,1))};const fresh=m.first===b.t+1?1:0;
    if(o.t==='atk'){let d=0,ko=0,first=0;(o.wide?foes.map((_,j)=>j):[o.at]).forEach(j=>{const y=foes[j];if(b[f].mons[y].inn)return;const q=hitOf(b,k,i,o.n,y);if(!q)return;const w=held(b,k,i,o.n,y),h=(b[f].mons[y].hp+(w?b[f].mons[y].sub:0))/100,p=w||q.hi<=h?0:q.lo>=h?1:(q.hi-h)/(q.hi-q.lo);d+=Math.min(1,(q.lo+q.hi)/2/h)*o.ac;ko+=p*o.ac;if(p>.5&&(o.pr>0||(speed(b,k,i)>speed(b,f,y))!==b.tr>0))first=1});F.dmg=Math.min(1.5,d);F.ko=Math.min(1.5,ko);F.koFirst=first;F.wide=o.wide?1:0;F.pri=o.pr>0&&o.id!=='fakeout'?1:0;F.fake=o.id==='fakeout'?1:0;F.suck=o.sk?1:0;F.doomed=quick*(o.pr>0?0:1)}
    else if(o.t==='guard'){F.guard=1;F.gDang=dang;F.gQuick=quick;F.gFresh=fresh;F.gT1=b.t===0?1:0;F.gAlone=b[k].act.length===1?1:0}
    else if(o.t==='sw'){F.sw=1;F.sDang=dang;F.sQuick=quick;F.sFresh=fresh;F.sT1=b.t===0?1:0;F.sUnk=o.unk?1:0;F.sIn=takes(b,k,o.to)}
    else F['k_'+o.t]=1;return F};
  const likely=(b,k,i,W)=>{const key=k+i;if(b===s0&&cache.has(key))return cache.get(key);const O=options(b,k,i);let L=O.map(o=>{const F=feat(b,k,i,o);let z=0;for(const q in F)z+=(W[q]||0)*F[q];return{o,z}});const m=Math.max(...L.map(q=>q.z));L.forEach(q=>q.p=Math.exp(q.z-m));const T=L.reduce((a,q)=>a+q.p,0);L.forEach(q=>q.p/=T);L.sort((a,b)=>b.p-a.p);if(b===s0)cache.set(key,L);return L};
  return{who,speed,hitOf,held,options,feat,likely,nameOf,moveset}}
// Fitted on 73,000 choices from 3,654 public ladder games (December 2026). On games it hadn't seen, things it gave 25% happened 25% of the time, and so on up.
export const LIKE={"use":1.576,"k_tr":1.106,"k_help":1.506,"dmg":1.771,"ko":-0.16,"koFirst":0.431,"wide":0.486,"pri":-0.144,"fake":2.108,"suck":-0.131,"doomed":-0.63,"guard":0.052,"gDang":1.157,"gQuick":0.457,"gFresh":-0.064,"gT1":-0.084,"gAlone":0.035,"sw":0.066,"sDang":1.228,"sQuick":0.276,"sFresh":-0.721,"sT1":0.361,"sUnk":-0.198,"sIn":-0.604,"k_tail":1.878,"k_oth":1.46,"k_boost":1.578,"k_scr":2.337,"k_redir":1.685,"k_st":1.36,"k_wide":1.213};
const copy=s=>({...s,p1:{...s.p1,act:[...s.p1.act],mons:s.p1.mons.map(m=>({...m,b:{...m.b}}))},p2:{...s.p2,act:[...s.p2.act],mons:s.p2.mons.map(m=>({...m,b:{...m.b}}))}});
// The board as the moves are about to happen: Megas and the weather or terrain they bring are in, since both players expect them
export function ready(g,s){const b=copy(s),T=g.events.filter(e=>e.t===s.t+1),first=T.findIndex(e=>e.k==='move');T.forEach((e,j)=>{if(e.k==='special'&&e.kind==='mega'){const q=b[e.s].mons[e.i];if(!q.mega&&orders(e.to))q.b.spa=Math.min(6,(q.b.spa||0)+1);q.mega=e.to}if(e.k==='field'&&e.on&&(first<0||j<first)){if(e.what==='wx')b.wx=e.v;if(e.what==='ter')b.ter=e.v}});return b}
// Which of the listed options that was
export const matchOf=(a,O,foes)=>!a?-1:a.t==='sw'?(j=>j>=0?j:O.findIndex(o=>o.unk))(O.findIndex(o=>o.t==='sw'&&!o.unk&&o.to===a.to)):(L=>L.length>1?L.find(j=>foes[O[j].at]===a.aim)??-1:L[0]??-1)(O.map((o,j)=>o.id===a.id?j:-1).filter(j=>j>=0));

const clearsInt=/^(Clear Body|White Smoke|Full Metal Body|Hyper Cutter|Inner Focus|Oblivious|Own Tempo|Scrappy|Guard Dog|Good as Gold|Defiant|Competitive|Mirror Armor)$/;
const bump=(m,o)=>{for(const k in o)m.b[k]=clamp((m.b[k]||0)+o[k],-6,6)};
// Plays one set of choices out. Rolls, accuracy and a Focus Sash that can change who's left standing split it into separate outcomes.
export function playOut(T,g,b0,acts,env){const out=[];
  const enter=(b,k,i,j)=>{const S=b[k],a=S.act.indexOf(i);S.mons[i].b={};S.mons[i].sub=0;S.act[a]=j;const m=S.mons[j];m.seen=true;m.b={};m.first=b.t+2;const c=T.who(b,k,j);if(orders(m.mega||''))m.b.spa=1;
    // Tatsugiri hops in as soon as it and Dondozo are out together
    const sp=q=>idOf(g.sides[k].mons[q].species),dz=S.act.find(q=>sp(q)==='dondozo'&&!S.mons[q].cmd),tg=S.act.find(q=>/^tatsugiri/.test(sp(q))&&!S.mons[q].mega&&T.who(b,k,q)?.p.ability==='Commander');if(dz!==undefined&&tg!==undefined){S.mons[tg].inn=S.mons[dz].cmd=true;bump(S.mons[dz],{atk:2,def:2,spa:2,spd:2,spe:2})}
    if(c?.p.ability==='Intimidate')for(const y of b[other(k)].act){if(b[other(k)].mons[y].sub>0)continue;const d=T.who(b,other(k),y),ab=d?.p.ability;if(ab==='Defiant')bump(b[other(k)].mons[y],{atk:1});else if(ab==='Competitive')bump(b[other(k)].mons[y],{spa:2,atk:-1});else if(!clearsInt.test(ab||''))bump(b[other(k)].mons[y],{atk:-1})}};
  const step=(b,left,x,p)=>{if(!left.length){out.push({p,b:finish(b)});return}
    let n=0;for(let q=1;q<left.length;q++){const A=left[q],B=left[n],d=A.o.pr-B.o.pr;if(d>0||d===0&&(sp=>b.tr>0&&A.o.t!=='sw'?sp<0:sp>0)(T.speed(b,A.k,A.i)-T.speed(b,B.k,B.i)))n=q}
    // Right after a Round, a partner's Round goes next whatever its Speed, at double power
    const nx=x.rd?left.findIndex(q=>q.k===x.rd&&q.o.id==='round'):-1;if(nx>=0)n=nx;
    const a=left[n],rest=left.filter((_,q)=>q!==n),{k,i,o}=a,f=other(k),m=b[k].mons[i],go=(c,y,q)=>step(c,rest,y,p*q);
    if(m.ko||!b[k].act.includes(i)||x.fl[k+i]||m.st==='slp')return go(b,x,1);
    const twin=o.id==='round'&&x.rd===k?2:1;if(o.id==='round')x={...x,rd:k};
    if(o.t==='sw'){const c=copy(b);enter(c,k,i,o.to);return go(c,x,1)}
    if(o.t==='guard')return go(b,{...x,g:{...x.g,[k+i]:1}},1);
    if(o.t==='redir')return go(b,{...x,r:{...x.r,[k]:i}},1);
    if(o.t==='wide')return go(b,{...x,w:{...x.w,[k]:1}},1);
    if(o.t==='help'){const q=b[k].act.find(q=>q!==i);return go(b,q===undefined?x:{...x,h:{...x.h,[k+q]:1}},1)}
    if(o.t==='tail'||o.t==='scr'){const c=copy(b);c[k][o.sc||'tail']=o.sc?6:5;return go(c,x,1)}
    if(o.t==='tr'){const c=copy(b);c.tr=b.tr?0:6;return go(c,x,1)}
    if(o.t==='boost'){const c=copy(b);bump(c[k].mons[i],BOOST[o.id]);return go(c,x,1)}
    if(o.id==='substitute'){const c=copy(b),w=c[k].mons[i];if(w.hp>25&&!w.sub){w.hp-=25;w.sub=25}return go(c,x,1)}
    if(o.t==='oth')return go(b,x,1);
    // Attacks and status moves: find who's in that spot now
    const real=q=>q!==undefined&&b[f].mons[q].inn?b[f].act.find(z=>!b[f].mons[z].inn):q;let L=o.wide?b[f].act.filter(q=>!b[f].mons[q].inn):[(q=>q!==undefined?q:b[f].act[0])(x.slot[f][o.at]!==undefined?spot(b,x,f,o.at):undefined)].map(real).filter(q=>q!==undefined);const R=x.r[f];if((!o.wide||o.dd)&&R!==undefined&&!b[f].mons[R].ko&&b[f].act.includes(R)&&!(T.who(b,k,i)?.types.includes('Grass')))L=[R];
    else if(o.dd)L=L.filter(y=>!x.g[f+y]&&T.hitOf(b,k,i,o.n,y)?.hi>0); // a dart that would do nothing goes to the other one
    if(o.wide&&!o.dd&&x.w[f]||!L.length)return go(b,x,1);
    if(o.t==='st'){const y=L[0];if(x.g[f+y]||b[f].mons[y].st||T.held(b,k,i,o.n,y))return go(b,x,1);const c=copy(b);c[f].mons[y].st=o.st;go(c,x,o.ac);if(o.ac<1)go(b,x,1-o.ac);return}
    if(o.sk&&!left.some(q=>q.k===f&&q.i===L[0]&&q.o.t==='atk'))return go(b,x,1);
    if(o.pr>0&&b.ter==='psychic')return go(b,x,1);
    let Z=[{c:b,q:1,y:x}];const any=[],brk=/^(feint|hyperspacefury|hyperspacehole)$/.test(o.id); // these hit through Protect and break it for everyone after
    for(const y of L){if(x.g[f+y]&&!brk)continue;const h=T.hitOf(b,k,i,o.n,y,darts(o.n)?L:undefined);if(!h||h.hi<=0)continue;any.push(y);const both=darts(o.n)&&L.length<2;const up=(x.h[k+i]?1.5:1)*twin,lo=h.lo*up,hi=h.hi*up,N=[];
      for(const z of Z){const t=z.c[f].mons[y];if(t.sub>0&&T.held(z.c,k,i,o.n,y)){const av=o.ac,c=copy(z.c);c[f].mons[y].sub=Math.max(0,t.sub-Math.round(50*(lo+hi)));const v={...z.y};if(brk){v.g={...v.g,[f+y]:0};v.w={...v.w,[f]:0}}N.push({c,q:z.q*av,y:v});if(av<1)N.push({c:copy(z.c),q:z.q*(1-av),y:{...z.y}});continue}const hp=t.hp/100,d=T.who(z.c,f,y),ko=hi<=hp?0:lo>=hp?1:(hi-hp)/(hi-lo),sash=t.hp===100&&!t.gone&&!both?d?.sash||0:0,put=(q,to,ko,gone)=>{if(q<.04)return;const c=copy(z.c),w=c[f].mons[y];w.hp=to;if(gone)w.gone=true;if(ko){if(w.cmd)c[f].mons.forEach(q=>q.inn=false);w.cmd=false;w.ko=true;w.b={};w.sub=0;c[f].act=c[f].act.filter(j=>j!==y)}else{if(SLOW.test(o.id))bump(w,{spe:-1})}const v={...z.y};if(brk){v.g={...v.g,[f+y]:0};v.w={...v.w,[f]:0}}if(o.id==='fakeout'&&!ko)v.fl={...v.fl,[f+y]:1};N.push({c,q:z.q*q,y:v})};
        const w=t.st==='slp'&&o.id==='wakeupslap'?1:1;put(o.ac*ko*(1-sash)*w,0,true);put(o.ac*ko*sash,1,false,true);put(o.ac*(1-ko),Math.max(1,Math.round(100*(hp-Math.min(hp-.01,(lo+Math.min(hi,hp))/2)))),false);if(o.ac<1)put(1-o.ac,t.hp,false)}
      const s=N.reduce((a,q)=>a+q.q,0)||1,was=Z.reduce((a,q)=>a+q.q,0);N.forEach(q=>q.q*=was/s);Z=N}
    if(DROP[o.id]&&any.length)Z=Z.map(z=>{const c=z.c===b?copy(b):z.c;bump(c[k].mons[i],DROP[o.id]);return{...z,c}});
    if(any.length&&T.who(b,k,i)?.p.item==='Life Orb'&&!m.gone)Z.forEach(z=>{const w=z.c[k].mons[i];if(w.hp>10)w.hp-=10});
    for(const z of Z)go(z.c,z.y,z.q)};
  const spot=(b,x,f,at)=>{const was=x.slot[f][at];if(b[f].act.includes(was))return was;const sw=acts.find(a=>a.k===f&&a.i===was&&a.o.t==='sw');return sw&&b[f].act.includes(sw.o.to)?sw.o.to:undefined};
  // Same count as timeline(): Tailwind reads 4, 3, 2 after each turn, then it's gone.
  const tick=n=>n>2?n-1:0;
  const finish=b0=>{const b=copy(b0);b.t++;b.tr=tick(b.tr);for(const k of['p1','p2']){const S=b[k];for(const q of['tail','ref','ls','veil'])S[q]=tick(S[q]);const want=Math.min(2,S.size-S.mons.filter(m=>m.ko).length);while(S.act.length<want){const j=S.mons.findIndex((m,j)=>m.seen&&!m.ko&&!S.act.includes(j));if(j<0)break;S.act.push(j);S.mons[j].first=b.t+1;S.mons[j].b={};S.mons[j].sub=0}}return b};
  step(b0,acts,{g:{},fl:{},r:{},w:{},h:{},slot:{p1:[...b0.p1.act],p2:[...b0.p2.act]}},1);const t=out.reduce((a,q)=>a+q.p,0)||1;out.forEach(q=>q.p/=t);return out}
// A Choice item keeps its holder on the first move it used since it came in. holds(k, i): its item, when that's known for sure.
export function choiceLock(g,k,i,t,env){const m=g.sides[k].mons[i];if(!/^Choice/.test(env.holds?.(k,i)||m.items.find(q=>/^Choice/.test(q))||''))return'';let id='';for(const e of g.events){if(e.t>=t)break;if(e.s!==k||e.i!==i)continue;if(e.k==='switch')id='';else if(e.k==='itemused')return'';else if(e.k==='move'&&!e.copied&&!id)id=e.m}return id==='struggle'?'':id}
// Everything about one turn for one player. known(j): which of your own are in your four.
export function study(g,S,my,t,env){const s=ready(g,S[t-1]),foe=other(my);env.expect?.(s);wear(g,s,env.side);s.known=g.sides[my].mons.map((_,j)=>env.brought(j));if(!s[my].act.length||!s[foe].act.length)return null;const T=table(g,s,{lock:(k,i)=>choiceLock(g,k,i,t,env),...env,mine:my}),me=s[my].act,you=s[foe].act;
  const memo=new Map,left=(b,k)=>b[k].size-b[k].mons.filter(m=>m.ko).length,val=(b,quick)=>{const a=left(b,my),c=left(b,foe);if(!c)return 1;if(!a)return 0;const key=quick+JSON.stringify([b.tr,b.ter,b.wx,['p1','p2'].map(k=>[b[k].tail,b[k].act,b[k].mons.map(m=>m.seen?[Math.round(m.hp/3),m.st,m.b,m.gone,m.gd===b.t-1,m.sub||0,m.inn?1:0]:0)])]);if(memo.has(key))return memo.get(key);const p=chance(g,b,quick?{...env.S,quick:true}:env.S,true),v=my==='p1'?p:1-p;memo.set(key,v);return v};
  const opt=me.map(i=>T.options(s,my,i)),likely=you.map(i=>T.likely(s,foe,i,LIKE).filter((q,j)=>j<9&&(q.p>=.03||j<3)));if(opt.some(o=>!o.length)||likely.some(l=>!l.length))return null;
  const cross=(A,ok)=>A.length>1?A[0].flatMap(a=>A[1].filter(b=>ok(a,b)).map(b=>[a,b])):A[0].map(a=>[a]),two=(a,b)=>!(a.t==='sw'&&b.t==='sw'&&a.to===b.to);
  let Q=cross(likely,(a,b)=>two(a.o,b.o)).map(r=>({r:r.map(q=>q.o),p:r.reduce((a,q)=>a*q.p,1)})).sort((a,b)=>b.p-a.p).slice(0,20);const tot=Q.reduce((a,q)=>a+q.p,0);Q.forEach(q=>q.p/=tot);
  const P=cross(opt,two),did=me.map((i,j)=>{const a=acted(g,my,i,t),m=opt[j][0].id==='pass'?0:matchOf(a,opt[j],you);return m<0?null:opt[j][m]}),acts=(a,r)=>[...a.map((o,j)=>({k:my,i:me[j],o})),...r.map((o,j)=>({k:foe,i:you[j],o}))];
  const ev=(a,L,quick)=>L.map(q=>playOut(T,g,s,acts(a,q.r),env).reduce((v,z)=>v+z.p*val(z.b,quick),0));
  const sum=(V,L)=>{const w=L.reduce((a,q)=>a+q.p,0),mean=V.reduce((a,v,j)=>a+v*L[j].p,0)/w;let m=0,x=0;for(const j of V.map((_,j)=>j).sort((a,b)=>V[a]-V[b])){const q=Math.min(L[j].p/w,.25-m);if(q<=0)break;x+=q*V[j];m+=q}return{mean,bad:x/m}},same=(a,b)=>a.every((o,j)=>o===b[j]);
  const Lq=Q.slice(0,7);let C=P.map(a=>({a,...sum(ev(a,Lq,true),Lq)})).sort((x,y)=>y.mean+y.bad-x.mean-x.bad),keep=C.slice(0,12);C.slice().sort((x,y)=>y.mean-x.mean).slice(0,4).forEach(q=>keep.includes(q)||keep.push(q));const all=did.every(Boolean);if(all&&!keep.some(q=>same(q.a,did))){const q=C.find(q=>same(q.a,did));if(q)keep.push(q)}
  const R=keep.map(q=>{const V=ev(q.a,Q,false);return{a:q.a,V,...sum(V,Q)}});R.forEach(q=>q.safe=(q.mean+q.bad)/2);const by=k=>[...R].sort((a,b)=>b[k]-a[k]);
  const D=all?R.find(q=>same(q.a,did))||null:null,safest=by('safe')[0],best=by('mean')[0];
  // What they really did, when everyone on their side got to act: how your play and the others did against exactly that
  const Of=you.map(i=>T.options(s,foe,i)),fa=you.map((i,j)=>{const a=acted(g,foe,i,t),m=matchOf(a,Of[j],me);return m<0?null:Of[j][m]}),hit=D&&fa.every(Boolean)?q=>ev(q.a,[{r:fa}],false)[0]:null;
  return{t,me,you,s,now:val({...s,t:s.t},false),safest,best,list:by('safe'),did:D,part:did,replies:Q,likely,real:hit?{did:hit(D),safest:hit(safest),best:hit(best)}:null}}
// How your play compares. Behind means looking for the best way back instead of the safest play. gap: how much it gave up; read: it beat the pick against what they really did.
export function verdict(R,now){const behind=now<.4,top=behind?R.best:R.safest,d=R.did;if(!d)return{behind,top};const s=top.safe-d.safe,m=R.best.mean-d.mean,ok=d===top||s<.03&&m<.04||behind&&m<.03;return{behind,top,s,m,ok,gap:behind?m:s,read:!ok&&!!R.real&&R.real.did-R.real[behind?'best':'safest']>.03}}
// One turn boiled down for the habits list: how it stood, whether it was the safe play, and for each of yours what was safest against what you did
const sort=o=>o.t==='guard'?'g':o.t==='sw'?'s':'a';
export function grade(R,now){const v=verdict(R,now);if(!R.did)return null;return{z:v.behind?'b':now>=.6?'a':'e',ok:v.ok?1:0,known:R.real?1:0,read:v.read?1:0,m:v.top.a.map((o,j)=>{const q=R.did.a[j];return[R.me[j],sort(o),sort(q),o.t==='atk'&&q.t==='atk'&&!o.wide&&!q.wide&&o.at!==q.at?1:0]})}}
// Adds up graded turns: [how often it came up, how often you did it]
export const HAB={atkG:['g','a'],gAtk:['a','g'],stay:['s','ag'],left:['ag','s'],aim:['a','a']};
export function tally(L){const T={n:0,ok:0,known:0,read:0,z:{a:[0,0],e:[0,0],b:[0,0]},h:{}};for(const k in HAB)T.h[k]=[0,0,{}];for(const q of L){T.n++;T.ok+=q.ok;T.z[q.z][0]++;T.z[q.z][1]+=q.ok;if(!q.ok){T.known+=q.known;T.read+=q.read}
    for(const[i,o,d,aim]of q.m)for(const k in HAB){const[w,y]=HAB[k],H=T.h[k];if(!w.includes(o)||k==='aim'&&d!=='a')continue;H[0]++;if(!q.ok&&(k==='aim'?aim:y.includes(d))){H[1]++;H[2][i]=(H[2][i]||0)+1}}}return T}
