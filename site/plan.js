// Game plans played out: your first turns against what they're likely to lead and do. Each turn compares your plan with the safest play,
// overall and for each way the game could stand by then, grouped by who has fainted.
import{idOf}from'./replay.js';import{chance}from'./board.js';import{look}from'./plays.js';import{board,SETS}from'./leads.js';
export const PIVOT=/^(voltswitch|uturn|flipturn|partingshot|chillyreception|teleport|batonpass|shedtail)$/;
const PASS=/:(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct)$/,N=12,HOLD=/^(Clear Body|White Smoke|Full Metal Body|Hyper Cutter|Inner Focus|Oblivious|Own Tempo|Scrappy|Guard Dog|Good as Gold)$/;
// Keeps n boards that stand in for all of them: likelier ones are kept more often, and the odds still add up
export function thin(L,n){const tot=L.reduce((a,q)=>a+q.p,0);if(L.length<=n||!tot)return L;const step=tot/n,out=[];let at=step/2,sum=0;for(const q of L){let c=0;sum+=q.p;while(at<sum&&out.length<n+1){c++;at+=step}if(c)out.push({...q,p:c*step})}return out}
// Ladder teams that fit, boiled down to their usual leads: who's in back and who Mega Evolves the most often behind each
export function field(L,most=6){const by={},mode=(X,f)=>{const m={};for(const x of X){const k=f(x);if(k)m[k]=(m[k]||0)+1}return Object.entries(m).sort((a,b)=>b[1]-a[1])[0]?.[0]||''};
  for(const x of L){const k=[x.m[0],x.m[1]].sort().join();(by[k]??=[]).push(x)}
  const G=Object.entries(by).sort((a,b)=>b[1].length-a[1].length).slice(0,most),n=G.reduce((a,q)=>a+q[1].length,0);
  return{cover:n/(L.length||1),leads:G.map(([k,X])=>{const lead=k.split(','),full=X.filter(x=>x.s===4),back=(mode(full,x=>[x.m[2],x.m[3]].sort().join())||mode(X,x=>[x.m[2],x.m[3]].sort().join())).split(','),six=X.find(x=>back.every(b=>x.m.includes(b))).m;
    return{k:lead,p:X.length/n,mega:mode(X,x=>x.z>=0?x.m[x.z]:''),six:[...lead,...back,...six.filter(q=>!lead.includes(q)&&!back.includes(q))]}})}}
// o.mine: your four in order (two leads, then the back): {n, mega, item, mv:[names]}. o.turns: per turn {slot: {m: move id, at: their species id or '', to: slot, mg}}.
// o.foes: [{six:[names], mega: {name: form}, p}]. E: {p1, p2} evaluators, usage(name) their common moves. tick: called between boards so the screen can keep up.
export async function run(o,E,usage,tick=async()=>{}){const S={...E.p2,side:{p1:E.p1}},side=k=>k==='p1'?E.p1:E.p2,out=[],good=(g,b)=>chance(g,b,{...S,quick:true},true);
  const env=nd=>({side,S,usage,moves:(k,i)=>k==='p1'?o.mine[i].mv:null,holds:()=>'',lock:(k,i)=>k==='p1'&&/^Choice/.test(o.mine[i].item||'')&&!nd.b.p1.mons[i].gone?nd.lock[i]||'':''});
  const nameOf=(g,b,k,i)=>b[k].mons[i].mega||g.sides[k].mons[i].species,abOf=(g,b,k,i)=>side(k).mon(nameOf(g,b,k,i),true,{})?.p.ability;
  const lay=(g,b,k,i)=>{const f=SETS[abOf(g,b,k,i)];if(f)b[f[0]]=f[1]},cow=(g,b,k,i)=>{if(abOf(g,b,k,i)!=='Intimidate')return;const f=k==='p1'?'p2':'p1';for(const y of b[f].act){const m=b[f].mons[y],d=abOf(g,b,f,y),up=(q,n)=>m.b[q]=Math.max(-6,Math.min(6,(m.b[q]||0)+n));if(m.sub>0)continue;if(d==='Defiant')up('atk',1);else if(d==='Competitive'){up('spa',2);up('atk',-1)}else if(!HOLD.test(d||''))up('atk',-1)}};
  // Their Mega goes off as soon as it can. Yours waits for the turn you picked.
  const evolve=(nd,n)=>{const{g,b,f}=nd,go=(k,i,to)=>{b[k].mons[i].mega=to;lay(g,b,k,i)};if(!b.p2.mons.some(m=>m.mega))for(const i of b.p2.act){const to=f.mega[g.sides.p2.mons[i].species];if(to){go('p2',i,to);break}}
    if(!b.p1.mons.some(m=>m.mega))for(const i of b.p1.act)if(o.turns[n]?.[i]?.mg&&o.mine[i].mega){go('p1',i,o.mine[i].mega);break}};
  let L=o.foes.map(f=>{const mg=i=>o.turns[0]?.[i]?.mg?o.mine[i].mega||'':'',F=f.six.slice(0,2),ms=F.map(q=>f.mega[q]||''),B=board({p1:[0,1].map(i=>({n:o.mine[i].n,mega:mg(i)})),p2:F.map((n,i)=>({n,mega:i&&ms[0]?'':ms[i]}))},E),{g,s}=B,blank=()=>({hp:100,st:'',b:{},seen:false,ko:false,mega:'',gone:false,first:-9,gd:-1,mv:[]});
    o.mine.slice(2).forEach(q=>{g.sides.p1.mons.push({species:q.n});s.p1.mons.push(blank())});f.six.slice(2).forEach(n=>{g.sides.p2.mons.push({species:n});s.p2.mons.push(blank())});s.p1.size=o.mine.length;s.p2.size=4;return{g,b:s,f,p:f.p,lock:{},ko:{p1:[],p2:[]}}});
  const lab=(g,q)=>q.a.map((z,j)=>[q.me[j],z.t==='sw'?'>'+z.to:z.id]).sort((x,y)=>x[0]-y[0]).map(z=>z.join(':')).join('|');
  for(let n=0;n<3;n++){const plan=o.turns[n]||{},R=[];
    for(const nd of L){await tick(n,R.length/L.length);if(n)evolve(nd,n);const{g,b}=nd;b.known=o.mine.map(()=>true);let q=null;try{q=look(g,b,'p1',env(nd),{raw:true})}catch(e){console.error(e)}if(!q){R.push({nd,q:null});continue}
      const on=q.you.map(i=>idOf(g.sides.p2.mons[i].species)),fit=(z,i)=>{const a=plan[i];if(!a)return true;if(a.to!==undefined&&!a.m)return z.t==='sw'&&z.to===a.to;return z.id===a.m&&(!a.at||z.at===undefined||z.at<0||!on.includes(a.at)||on[z.at]===a.at)};
      const how=c=>c.a.reduce((x,z,j)=>x+(plan[q.me[j]]&&fit(z,q.me[j])?1:0),0),safe=c=>(c.mean+c.bad)/2,set=q.me.filter(i=>plan[i]).length,top=Math.max(...q.C.map(how)),mine=q.C.filter(c=>how(c)===top).sort((x,y)=>safe(y)-safe(x))[0],best=q.C[0],M=new Map;
      for(const c of q.C){const k=lab(g,{a:c.a,me:q.me});if(!M.has(k))M.set(k,safe(c)-safe(best))}
      const cant=q.me.filter((i,j)=>plan[i]&&!fit(mine.a[j],i)),gone=Object.keys(plan).map(Number).filter(i=>b.p1.mons[i]?.ko);
      R.push({nd,q,mine,best,M,cant,gone,planned:set>0,gap:safe(best)-safe(mine),done:set===0?0:1})}
    const ok=R.filter(r=>r.q);if(!ok.length)break;
    // Many boards into one line of advice
    const sum=X=>{const w=X.reduce((a,r)=>a+r.nd.p,0),av=f=>X.reduce((a,r)=>a+r.nd.p*f(r),0)/w,K={};for(const r of X)for(const[k,v]of r.M){const z=K[k]??={k,w:0,v:0};z.w+=r.nd.p;z.v+=r.nd.p*v}
      const ZK=Object.values(K).map(z=>({k:z.k,on:z.w/w,v:(z.v-.12*(w-z.w))/w})).sort((x,y)=>y.v-x.v),pro=k=>k.split('|').filter(z=>PASS.test(z)).length,
        // Near ties go to the play that does something
        best=ZK.filter(z=>z.v>=ZK[0].v-.02).sort((x,y)=>pro(x.k)-pro(y.k)||y.v-x.v)[0],cant={};X.forEach(r=>{r.cant.forEach(i=>cant[i]=(cant[i]||0)+r.nd.p/w)});
      // The one thing they could do that hurts your plan the most, weighing how likely it is
      const D={};for(const r of X){const V=r.mine.V,m=r.mine.mean,qs=r.q.Lq.reduce((a,q)=>a+q.p,0);r.q.Lq.forEach((q,j)=>q.r.forEach((z,i)=>{if(z.t!=='atk'&&z.t!=='st')return;const who=idOf(r.nd.g.sides.p2.mons[r.q.you[i]].species),k=who+'|'+z.n+'|'+(z.at>=0?r.q.me[z.at]:'');const d=D[k]??={who,n:z.n,at:z.at>=0?r.q.me[z.at]:-1,p:0,c:0};d.p+=r.nd.p*q.p/qs/w;d.c+=r.nd.p*q.p/qs/w*(m-V[j])}))}
      const bad=Object.values(D).filter(d=>d.p>=.06&&d.c/d.p>=.05).sort((x,y)=>y.c-x.c)[0]||null;
      if(o.debug)console.log(Object.values(K).map(z=>[z.k,(100*(z.v-.12*(w-z.w))/w).toFixed(1),(z.w/w).toFixed(2)]).sort((x,y)=>y[1]-x[1]).slice(0,9).join('  '));
      return{p:w,now:av(r=>r.q.now),plan:{mean:av(r=>r.mine.mean),bad:av(r=>r.mine.bad)},gap:-av(r=>-r.gap)+best.v,best,planned:X.some(r=>r.planned),cant,bad}};
    const tot=ok.reduce((a,r)=>a+r.nd.p,0),G=new Map,key=r=>n?JSON.stringify([r.nd.ko.p2.map(i=>idOf(r.nd.g.sides.p2.mons[i].species)).sort(),[...r.nd.ko.p1].sort()]):r.nd.f.six.slice(0,2).map(idOf).join();
    const split=f=>{const m=new Map;for(const r of ok){const k=f(r);m.set(k,[...(m.get(k)||[]),r])}return[...m].map(([k,X])=>({k,X,p:X.reduce((a,r)=>a+r.nd.p,0)/tot})).sort((x,y)=>y.p-x.p)};
    let P=split(key),kind=n?'ko':'lead';if(n&&P.slice(0,4).reduce((a,q)=>a+q.p,0)<.6){P=split(r=>JSON.stringify([r.nd.ko.p2.length,r.nd.ko.p1.length]));kind='count'}
    out.push({n,kind,all:sum(ok),parts:P.filter(q=>q.p>=.07).slice(0,n?4:6).map(q=>({k:kind==='lead'?q.k.split(','):JSON.parse(q.k),share:q.p,...sum(q.X)}))});
    // On to the next turn: your plan, or the safest play where there isn't one
    const kids=[];for(const r of ok){const{nd,q,mine,best}=r,a=(r.planned?mine:q.C.filter(c=>lab(nd.g,{a:c.a,me:q.me})===out.at(-1).all.best.k)[0]||best).a,{g}=nd;const bench=(b,k)=>b[k].mons.map((m,i)=>i).filter(i=>!b[k].mons[i].ko&&!b[k].act.includes(i)&&(k==='p1'||b[k].mons[i].seen||i<4));
      const fill=(b,k)=>{const C=bench(b,k);if(C.length<2)return C[0]??-1;let top=-1,v=0;for(const j of C){const m=b[k].mons[j],was=m.seen;m.seen=true;b[k].act.push(j);const x=good(g,b),y=k==='p1'?x:1-x;b[k].act.pop();m.seen=was;if(y>v){v=y;top=j}}return top};
      for(const z of q.Q)for(const u of q.play(a,z.r,{...env(nd),fill})){const c=u.b,p=nd.p*z.p*u.p;if(p<=0)continue;kids.push({nd,q,a,r:z.r,b:c,p})}}
    // How often each one goes down this turn if you follow the plan
    const odds=out.at(-1).odds={p1:{},p2:{}},kt=kids.reduce((x,k)=>x+k.p,0);for(const k of kids)for(const z of['p1','p2'])k.b[z].mons.forEach((m,i)=>{if(!m.ko||k.nd.b[z].mons[i].ko)return;const w=z==='p1'?i:idOf(k.nd.g.sides.p2.mons[i].species);odds[z][w]=(odds[z][w]||0)+k.p/kt});
    if(n===2)break;
    // Every situation that comes up often keeps its exact odds, with at least two boards to stand in for it
    const Z={},rest=[],all=kids.reduce((x,k)=>x+k.p,0);for(const k of kids)(Z[key2(k)]??=[]).push(k);const pick=[];for(const X of Object.values(Z)){const w=X.reduce((x,k)=>x+k.p,0)/all;X.sort((x,y)=>x.nd.f.six[0]<y.nd.f.six[0]?-1:1);if(w<.05)rest.push(...X);else pick.push(...thin(X,Math.max(2,Math.round(N*w))))}
    if(rest.length)pick.push(...thin(rest,Math.max(2,Math.round(N*rest.reduce((x,k)=>x+k.p,0)/all))));
    const next=pick.map(({nd,q,a,r,b:b0,p})=>{const g=nd.g,b=structuredClone(b0),lock={...nd.lock};
      const mv=(k,i,z)=>{const m=b[k].mons[i];if(z.t==='sw')return;if(z.t==='guard')m.gd=b.t;if(!m.mv.includes(z.n))m.mv.push(z.n);if(k==='p1'&&!lock[i])lock[i]=z.id};a.forEach((z,j)=>mv('p1',q.me[j],z));r.forEach((z,j)=>mv('p2',q.you[j],z));
      // Moves that swap out, once the turn is done
      a.forEach((z,j)=>{const i=q.me[j],to=o.turns[n]?.[i]?.to;if(!PIVOT.test(z.id)||!b.p1.act.includes(i))return;const free=b.p1.mons.map((_,x)=>x).filter(x=>!b.p1.mons[x].ko&&!b.p1.act.includes(x)),x=free.includes(to)?to:free[0];if(x===undefined)return;b.p1.act[b.p1.act.indexOf(i)]=x;b.p1.mons[i].b={};b.p1.mons[i].sub=0;const m=b.p1.mons[x];m.seen=true;m.b={};m.first=b.t+1;cow(g,b,'p1',x)});
      for(const[k,was,A]of[['p1',q.me,a],['p2',q.you,r]])for(const i of b[k].act)if(!was.includes(i)){lay(g,b,k,i);if(!A.some(z=>z.t==='sw'&&z.to===i)&&!(k==='p1'&&A.some(z=>PIVOT.test(z.id))))cow(g,b,k,i)}
      o.mine.forEach((_,i)=>{if(!b.p1.act.includes(i))delete lock[i]});
      return{g,b,f:nd.f,p,lock,ko:Object.fromEntries(['p1','p2'].map(k=>[k,b[k].mons.flatMap((m,i)=>m.ko?[i]:[])]))}}).filter(x=>x.b.p1.act.length&&x.b.p2.act.length);
    // Games that already ended there don't need a next turn
    if(!next.length)break;L=next}
  return out}
// Who has fainted on each side, by name for theirs
const key2=x=>x.b.p2.mons.flatMap((m,i)=>m.ko?[x.nd.g.sides.p2.mons[i].species]:[]).sort().join()+'|'+x.b.p1.mons.flatMap((m,i)=>m.ko?[i]:[]).join();
