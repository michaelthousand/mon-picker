// Missed chances: things you could have worked out at the time that would have left you better off. Only flags what was knowable then
// (your own moves, what they'd shown, and their common sets), and leaves out anything that wouldn't have worked or wouldn't have mattered.
import{idOf,other,timeline}from'./replay.js';import{chance,darts}from'./board.js';
const GUARD=/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct)$/,REDIR=/^(followme|ragepowder|spotlight)$/;
// Moves that need something the board can't promise: being attacked first, a charge turn, a first turn, or full HP
const SHAKY=/^(suckerpunch|thunderclap|upperhand|focuspunch|futuresight|doomdesire|fakeout|firstimpression|solarbeam|solarblade|electroshot|meteorbeam|skyattack|razorwind|fly|dig|dive|bounce|phantomforce|shadowforce|counter|mirrorcoat|metalburst|comeuppance|explosion|selfdestruct|mistyexplosion|finalgambit|lastresort|belch|poltergeist|synchronoise|dreameater|burnup|doubleshock|steelroller|hyperbeam|gigaimpact|steelbeam|mindblown|chloroblast|beatup|fling)$/,FULLHP=/^(eruption|waterspout|dragonenergy)$/;
const LIM=.05;
// How often a move really KOed in 3,700 ladder games, by how far its lowest roll cleared the target's HP. Close calls fail too often to count.
const sure=(over,known)=>known?over>=1.7?.97:over>=1.35?.92:over>=1.15?.86:0:over>=1.7?.93:0;
// Damage that says little about the target's bulk: power that changes, or a fixed amount
const ODD=/^(lastrespects|ragefist|superfang|naturesmadness|ruination|seismictoss|nightshade|counter|mirrorcoat|metalburst|comeuppance|finalgambit|endeavor|knockoff|storedpower|powertrip|electroball|gyroball|reversal|flail|eruption|waterspout|dragonenergy|hardpress|facade|acrobatics|assurance|avalanche|revenge|payback|fishiousrend|boltbeak|hex|infernalparade|barbbarrage|weatherball|terrainpulse|round)$/;
// env: E their side's evaluator (common sets), M yours (your saved sets where there are any), moves(i) your moves by name or [], scarf(i), acc(move id) 0 to 1, sash(species) share running Focus Sash
export function review(g,my,env){const{E,M}=env,S=timeline(g),foe=other(my),out=[],me=g.sides[my],them=g.sides[foe],my1=my==='p1',win=(s,full)=>{const p=chance(g,s,env.S||E,full);return my1?p:1-p};
  const V=S.map(s=>win(s)),nm=(k,i,s)=>s[k].mons[i].mega||g.sides[k].mons[i].species;
  const cp=s=>({...s,p1:{...s.p1,act:[...s.p1.act],mons:s.p1.mons.map(m=>({...m}))},p2:{...s.p2,act:[...s.p2.act],mons:s.p2.mons.map(m=>({...m}))}});
  // How much less one of theirs has been taking than its common set would, from what you'd already hit it with. 1 means as expected.
  // On 6,300 repeat hits in ladder games this cut the average damage error by about a quarter. Only ever lowers the estimate.
  const less=(i,cat,t)=>{let sum=0,n=0;for(const e of g.events){if(e.t>=t)break;if(e.k!=='move'||e.s!==my||e.t<1||e.copied||ODD.test(e.m)||M.move(e.name)?.category!==cat)continue;const s=S[e.t-1],s1=S[e.t];if(!s||!s1)continue;
    for(const h of e.hits){if(h.s!==foe||h.i!==i||h.n!==1||!(h.to>0)||h.crit||h.sub||h.from-h.to<4||g.events.some(q=>q.t===e.t&&(q.k==='boost'||q.k==='itemused')&&(q.s===my&&q.i===e.i||q.s===foe&&q.i===i)))continue;
      const a=M.mon(nm(my,e.i,s1),!s[my].mons[e.i].gone,s[my].mons[e.i].b),d=E.mon(nm(foe,i,s1),!s[foe].mons[i].gone,s[foe].mons[i].b),q=a&&d&&M.roll(a,d,e.name,M.field(s1,s[foe]));if(!q||!(q.hi>0))continue;
      sum+=Math.log(Math.min(2.2,Math.max(.35,(h.from-h.to)/(50*(q.lo+q.hi)*(s[my].mons[e.i].st==='brn'&&cat==='Physical'?.5:1)))));n++}}return n?Math.min(1,Math.exp(sum/(n+.2))):1};
  for(let t=1;t<=g.turns&&t<S.length;t++){const s=S[t-1],T=g.events.filter(e=>e.t===t),end=S[t],now=win(end,true),last=t===g.turns&&(!me.mons.some((m,i)=>!end[my].mons[i].ko)||!T.length);if(!T.length)continue;
    const mv=(k,i)=>T.find(e=>e.k==='move'&&e.s===k&&e.i===i&&!e.copied),idx=e=>T.indexOf(e),left=(k,i)=>T.find(e=>e.k==='switch'&&e.s===k&&s[k].act.includes(i)&&e.slot&&T.slice(0,idx(e)).every(q=>!(q.k==='faint'&&q.s===k&&q.i===i))&&slotOf(g,k,i,t)===e.slot);
    const died=(k,i)=>T.find(e=>e.k==='faint'&&e.s===k&&e.i===i),used=(k,i)=>{const e=mv(k,i);return e?e.m:''};
    // Who's out, as known when the turn began
    const box=(k,i,En)=>{const m=s[k].mons[i];return{i,k,m,c:En.mon(nm(k,i,s),!m.gone,m.b)}},A=s[my].act.map(i=>box(my,i,M)).filter(x=>x.c&&!x.m.inn),B=s[foe].act.map(i=>box(foe,i,E)).filter(x=>x.c&&!x.m.inn);
    const spd=x=>x.c.spe*(s[x.k].tail?2:1)*(x.m.st==='par'?.5:1)*(x.k===my&&env.scarf(x.i)&&!x.m.gone?1.5:1)*(x.m.gone?x.c.unb:1),first=(x,y,pr=0)=>pr>0||(spd(x)>spd(y)*1.02)!==(s.tr>0)&&spd(x)!==spd(y);
    const Fm=M.field(s,s[foe]),Ff=E.field(s,s[my]),brn=x=>x.m.st==='brn'&&x.c.ph?.5:1,fear=(y,x)=>E.best(y.c,x.c,y.m.mv,Ff,A.length<2)*brn(y);
    const rollOn=(x,y,n)=>M.on(x.c,y.c,n,Fm,B.filter(z=>z!==y).map(z=>z.c),A.length>1);
    // Undo helpers for the "what if" board: give HP back, bringing back anyone who only fainted because of it
    const heal=(b,k,i,d)=>{const m=b[k].mons[i];if(d<=0)return;const was=m.ko;m.hp=Math.min(100,m.hp+d);if(was&&m.hp>0){m.ko=false;m.st=s[k].mons[i].st;const sub=T.find((e,j)=>e.k==='switch'&&e.s===k&&j>idx(died(k,i)||T[0])&&e.slot===slotOf(g,k,i,t));if(sub){b[k].act=b[k].act.filter(q=>q!==sub.i);if(!s[k].mons[sub.i].seen)b[k].mons[sub.i].seen=true}if(b[k].act.length<2)b[k].act.push(i)}};
    const undo=(b,k,i)=>{for(const e of T)if(e.k==='move'&&e.s===k&&e.i===i)for(const h of e.hits)if(h.s!==k&&h.n>0)heal(b,h.s,h.i,h.from-h.to);if(T.some(e=>e.k==='side'&&e.on&&e.v==='tailwind'&&e.src?.s===k&&e.src.i===i))b[k].tail=0;if(T.some(e=>e.k==='field'&&e.what==='tr'&&e.s===k&&e.i===i))b.tr=s.tr>1?s.tr-1:0};
    // Someone fresh on their side who likely has Fake Out could have stopped any slower plan
    const flinch=(x,pr)=>s.ter!=='psychic'&&pr<3&&!x.c.types.includes('Ghost')&&B.some(z=>z.m.first===t&&[...z.m.mv,...z.c.mv].some(n=>idOf(n)==='fakeout')),swap=T.some(e=>e.k==='move'&&e.s===foe&&(e.m==='allyswitch'||REDIR.test(e.m)));
    // The board if your attacks had done what you'd expect: a Protect or a miss you couldn't have known about doesn't make the choice wrong. skip leaves one of yours out.
    const fair=skip=>{const b=cp(end);for(const x of A){if(x.i===skip)continue;const e=mv(my,x.i);if(e)for(const h of e.hits){if(h.s!==foe||!(h.res==='missed'||/^blocked/.test(h.res||'')))continue;const y=B.find(q=>q.i===h.i),z=b[foe].mons[h.i],q=y&&rollOn(x,y,e.name);if(!q||z.ko)continue;const d=(q.lo+q.hi)/2*brn(x)*100*env.acc(e.m);z.hp=Math.max(0,z.hp-d);if(z.hp<=0){z.ko=true;z.b={};b[foe].act=b[foe].act.filter(i=>i!==h.i)}}}return b};
    const add=o=>out.push({t,...o});
    for(const x of A){const e=mv(my,x.i),gone=left(my,x.i),can=env.moves(x.i),did=e?.m||'';
      // 1. A KO that was there. It had to be likely to land: moving first or not about to be KOed itself.
      if((e||gone)&&!lockedOut(g,my,x.i,t)&&!last){const koed=e&&e.hits.some(h=>h.s===foe&&h.to===0&&h.n>0);
        // Going for a likely KO, or for the one threatening you, was a fair target even if it then Protected
        // A spread move goes for both of them, whichever one the log names
        const wide=e&&(darts(e.name)&&B.length>1||/^allAdjacent/.test(M.move(e.name)?.target||'')||e.hits.filter(h=>h.s===foe).length>1),low=(q,y,n)=>q.lo*brn(x)*less(y.i,M.move(n)?.category,t),
          fairAim=e&&B.some(z=>{if(!(wide?e.hits.some(h=>h.s===foe&&h.i===z.i):e.aim?.s===foe&&e.aim.i===z.i))return false;const zq=rollOn(x,z,e.name);return zq&&sure(low(zq,z,e.name)/(z.m.hp/100),env.known(nm(foe,z.i,s)))*env.acc(did)>=.8||/^blocked/.test(e.hits.find(h=>h.i===z.i&&h.s===foe)?.res||'')&&A.some(q=>fear(z,q)>=q.m.hp/100*.75)});
        if(!koed&&!fairAim)for(const y of B){if(GUARD.test(did)&&B.some(z=>z.i!==y.i&&fear(z,x)>=x.m.hp/100*.95))continue;if(died(foe,y.i)||left(foe,y.i)||GUARD.test(used(foe,y.i))||swap)continue;const hp=y.m.hp/100;if(hp<=0)continue;
          if(hp===1&&!y.m.gone&&env.sash(nm(foe,y.i,s))>=.25)continue;let bestM=null;
          for(const n of can){const id=idOf(n);if(SHAKY.test(id)||FULLHP.test(id)&&x.m.hp<100||env.choice(x.i)&&x.m.mv.length&&lockMove(g,my,x.i,t)&&lockMove(g,my,x.i,t)!==id||id===did&&(wide||e.hits.some(h=>h.s===foe&&h.i===y.i)))continue;const q=rollOn(x,y,n),ac=env.acc(id),ko=q?sure(low(q,y,n)/hp,env.known(nm(foe,y.i,s))):0;if(!ko||ac<.8)continue;const pr=q.pri+(id==='grassyglide'&&s.ter==='grassy'?1:0);if(s.ter==='psychic'&&pr>0||flinch(x,pr))continue;
            if(B.reduce((a,z)=>a+(first(x,z,pr)?0:fear(z,x)),0)>=x.m.hp/100*.92)continue;const v=ac*ko;if(!bestM||v>bestM.v)bestM={n,v,ac,q,pr}}
          if(!bestM||bestM.n&&idOf(bestM.n)===did&&(!e.aim||e.aim.s!==foe||e.aim.i===y.i))continue;
          const b=fair(x.i);undo(b,my,x.i);if(first(x,y,bestM.pr))undo(b,foe,y.i);const z=b[foe].mons[y.i];z.hp=0;z.ko=true;z.b={};b[foe].act=b[foe].act.filter(i=>i!==y.i);
          if(gone){b[my].act=b[my].act.filter(i=>i!==gone.i);const q=b[my].mons[x.i];if(!q.ko&&!b[my].act.includes(x.i)&&b[my].act.length<2)b[my].act.push(x.i)}
          const c=(win(b,true)-win(fair(),true))*bestM.v;if(c>=LIM)add({k:'ko',i:x.i,j:y.i,m:bestM.n,ac:bestM.ac,p:bestM.v,cost:c,did:gone?'switch':e.name,at:e&&!wide&&e.aim&&e.aim.s===foe?e.aim.i:-1,hp:y.m.hp})}}
      // 2 and 3. Fainted to a threat you could see, with Protect ready, or caught by both of them before it could move
      const f=died(my,x.i);if(f&&!last){const hits=T.filter(q=>q.k==='move'&&q.s===foe&&q.hits.some(h=>h.s===my&&h.i===x.i&&h.n>0)&&idx(q)<idx(f)),both=new Set(hits.map(q=>q.i)).size>1,acted=e&&idx(e)<idx(f),val=acted?e.hits.reduce((a,h)=>a+(h.s===foe&&h.n>0?h.to===0?100:h.from-h.to:0),0):0,setup=acted&&T.some(q=>(q.k==='side'&&q.on||q.k==='field'&&q.on)&&(q.src?.s===my&&q.src.i===x.i||q.s===my&&q.i===x.i));
        const seen=B.reduce((a,y)=>a+fear(y,x),0),solo=Math.max(0,...B.map(y=>fear(y,x))),pro=can.find(n=>GUARD.test(idOf(n))),twice=GUARD.test(lastMove(g,my,x.i,t-1));
        if(hits.length&&s[foe].size-s[foe].mons.filter(m=>m.ko).length>1&&val<40&&!setup&&!GUARD.test(did)&&(both?seen:solo)>=x.m.hp/100*.95){
          if(pro&&!twice&&!lockedOut(g,my,x.i,t)){const b=cp(end);undo(b,my,x.i);const q=b[my].mons[x.i];q.ko=true;q.hp=0;heal(b,my,x.i,x.m.hp);const c=win(b,true)-now;if(c>=LIM)add({k:'guard',i:x.i,m:pro,both,cost:c,by:hits.map(h=>h.i),acted})}
          else if(both&&!acted&&s[my].mons.some((m,i)=>m.seen&&!m.ko&&!s[my].act.includes(i)))add({k:'two',i:x.i,cost:0,by:hits.map(h=>h.i)})}}
      if(e){// 4. Aimed at something it could never hit
        const im=!swap&&e.hits.length===1&&e.aim?.i===e.hits[0].i&&e.hits[0].res==='immune'&&e.hits[0].s===foe&&s[foe].act.includes(e.hits[0].i)?e.hits[0]:null;if(im){const y=B.find(b=>b.i===im.i),q=y&&M.roll(x.c,y.c,e.name,Fm);if(q&&q.hi===0)add({k:'imm',i:x.i,j:im.i,m:e.name,cost:0})}
        // 5. Protect again right after it worked
        if(GUARD.test(did)&&GUARD.test(lastMove(g,my,x.i,t-1))&&!failedLast(g,my,x.i,t-1))add({k:'twice',i:x.i,m:e.name,ok:!e.fail,cost:0})}}
    }
  // A loss that came back within two turns may have been a sack for position
  for(const o of out)if(['guard','two'].includes(o.k))o.sack=[o.t+1,o.t+2].some(k=>k<V.length&&V[k]>=V[o.t-1]-.02)&&V[o.t]<=V[o.t-1]+.02||V[o.t]>V[o.t-1]+.02;
  const best={};for(const o of out){const k=o.t+o.k+(o.k==='ko'?'':o.i);if(!best[k]||o.cost>best[k].cost)best[k]=o}
  return Object.values(best).map(o=>({...o,id:`${o.t}${o.k}${o.i}`})).sort((a,b)=>b.cost-a.cost||a.t-b.t)}
const slotOf=(g,k,i,t)=>{let s='';for(const e of g.events){if(e.t>=t&&!(e.t===0))break;if(e.k==='switch'&&e.s===k&&e.i===i)s=e.slot}return s};
const lastMove=(g,k,i,t)=>t<1?'':g.events.find(e=>e.t===t&&e.k==='move'&&e.s===k&&e.i===i)?.m||'',failedLast=(g,k,i,t)=>!!g.events.find(e=>e.t===t&&e.k==='move'&&e.s===k&&e.i===i)?.fail;
// Encore and Disable, from when they start until it leaves
const lockedOut=(g,k,i,t)=>{let on=0;for(const e of g.events){if(e.t>t)break;if(e.s!==k||e.i!==i)continue;if(e.k==='switch')on=0;else if(e.k==='start'&&/^(encore|disable)$/.test(idOf(e.v)))on=e.t+3}return on>=t};
const lockMove=(g,k,i,t)=>{let m='';for(const e of g.events){if(e.t>=t)break;if(e.s!==k||e.i!==i)continue;if(e.k==='switch')m='';else if(e.k==='move'&&!m)m=e.m}return m};
