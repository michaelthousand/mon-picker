// Best lead: how each of your pairs stands against everything their six might lead, weighted by how likely each lead is.
import{idOf}from'./replay.js';import{chance,orders}from'./board.js';
const SETS={Drought:['wx','sun'],Drizzle:['wx','rain'],'Sand Stream':['wx','sand'],'Snow Warning':['wx','snow'],'Electric Surge':['ter','electric'],'Grassy Surge':['ter','grassy'],'Psychic Surge':['ter','psychic'],'Misty Surge':['ter','misty']},HOLD=/^(Clear Body|Inner Focus|Oblivious|Own Tempo|Scrappy|Guard Dog|Hyper Cutter|White Smoke|Good as Gold|Full Metal Body)$/;
const SKIP=/^(fakeout|firstimpression|focuspunch|futuresight|doomdesire|lastresort|explosion|selfdestruct|mistyexplosion|dreameater|steelroller|belch)$/;
// The form its usual stone turns it into, when at least half of them carry one
export const formOf=(C,set,n)=>{const S=C.Generations.get(0).species,it=set(n)?.it?.[0];if(!it||it[1]<50||it[0]==='Eviolite'||!/ite( [XYZ])?$/.test(it[0]))return'';const e=it[0].match(/ ([XYZ])$/)?.[1];return S.get(idOf(n+'-Mega'+(e?'-'+e:'')))?.name||''};
// Turn 1 as the moves are about to happen: at most one Mega a side, its weather or terrain up, Intimidate done. L: {p1:[{n,mega}],p2:[...]}, E: {p1,p2} evaluators
export function board(L,E){const g={sides:{}},s={t:0,tr:0,wx:'',ter:''},on=[];
  for(const k of['p1','p2']){g.sides[k]={mons:L[k].map(q=>({species:q.n}))};s[k]={act:L[k].map((_,i)=>i),size:4,tail:0,ref:0,ls:0,veil:0,mons:L[k].map(q=>{const m={hp:100,st:'',b:{},seen:true,ko:false,mega:q.mega||'',gone:false,first:1,gd:-1,mv:[]};on.push({k,m,c:E[k].mon(q.mega||q.n,true,{}),b:E[k].mon(q.n,true,{})});return m})}}
  for(const k of['p1','p2']){const M=s[k].mons,sp=q=>idOf(L[k][q].n),dz=M.findIndex((_,q)=>sp(q)==='dondozo'),tg=M.findIndex((_,q)=>/^tatsugiri/.test(sp(q)));
    // Out together, Tatsugiri goes straight into Dondozo before it can Mega Evolve
    if(dz>=0&&tg>=0&&on.find(q=>q.m===M[tg]).b?.p.ability==='Commander'){M[tg].mega='';on.find(q=>q.m===M[tg]).c=null;M[tg].inn=M[dz].cmd=true;M[dz].b={atk:2,def:2,spa:2,spd:2,spe:2}}
    M.forEach(m=>{if(orders(m.mega))m.b.spa=1})}
  for(const o of[...on].sort((a,b)=>(b.c?.spe||0)-(a.c?.spe||0)))for(const a of new Set([o.b?.p.ability,o.c?.p.ability])){if(SETS[a])s[SETS[a][0]]=SETS[a][1];if(a==='Intimidate')for(const y of on)if(y.k!==o.k){const d=y.b?.p.ability,up=(q,n)=>y.m.b[q]=(y.m.b[q]||0)+n;if(d==='Defiant')up('atk',1);else if(d==='Competitive'){up('spa',2);up('atk',-1)}else if(!HOLD.test(d||''))up('atk',-1)}}return{g,s}}
// The hardest hits across the field, worst first. ko: the lowest roll KOs, at 85% accuracy or better, with no likely Focus Sash. first: it lands before the target moves.
export function threats(b,E){const out=[],s=b.s,all=['p1','p2'].flatMap(k=>s[k].mons.map((m,i)=>({k,i,m,c:E[k].mon(m.mega||b.g.sides[k].mons[i].species,true,m.b)}))).filter(q=>q.c&&!q.m.inn);
  for(const a of all)for(const d of all){if(a.k===d.k)continue;let best=null;const F=E[a.k].field(s,s[d.k]);for(const n of a.c.mv){const id=idOf(n);if(SKIP.test(id)||/^solar/.test(id)&&s.wx!=='sun'||id==='electroshot'&&s.wx!=='rain')continue;const q=E[a.k].on(a.c,d.c,n,F,all.filter(z=>z.k===d.k&&z!==d).map(z=>z.c),all.some(z=>z.k===a.k&&z!==a));if(!q)continue;const pri=(q.pri||0)+(id==='grassyglide'&&s.ter==='grassy'?1:0),ac=E[a.k].acc(n,a.c,d.c,s.wx);if(pri>0&&s.ter==='psychic')continue;
      const ko=q.lo>=1&&ac>=.85&&d.c.sash<.3,first=pri>0||a.c.spe*a.c.band>d.c.spe*d.c.band,v=(ko?2:0)+(first&&ko?1:0)+Math.min(1,(q.lo+q.hi)/2)*ac;if(!best||v>best.v)best={n,ko,first,v,pc:Math.min(1,(q.lo+q.hi)/2)}}
    if(best)out.push({k:a.k,i:a.i,j:d.i,...best})}return out.sort((x,y)=>y.v-x.v)}
// mine: [{n, mega}] your team (mega: the form it would take). leads: [{k:[species names], p}]. E: {p1: yours, p2: theirs}. Gives your pairs, best first.
export function rank(mine,leads,E,theirForm){const tot=leads.reduce((a,l)=>a+l.p,0)||1,out=[],score=b=>chance(b.g,b.s,{...E.p2,side:{p1:E.p1}});
  const theirs=leads.map(l=>{const f=l.k.map(theirForm);return{l,w:l.p/tot,o:f[0]&&f[1]?[[f[0],''],['',f[1]]]:[f]}});
  for(let i=0;i<mine.length;i++)for(let j=i+1;j<mine.length;j++){const a=mine[i],b=mine[j],opts=a.mega&&b.mega?[[a.mega,''],['',b.mega]]:[[a.mega||'',b.mega||'']];let best=null;
    for(const o of opts){const V=theirs.map(t=>{let w=null;for(const f of t.o){const B=board({p1:[{n:a.n,mega:o[0]},{n:b.n,mega:o[1]}],p2:t.l.k.map((n,q)=>({n,mega:f[q]}))},E),p=score(B);if(!w||p<w.p)w={p,B}}return{k:t.l.k,w:t.w,...w}}),mean=V.reduce((q,v)=>q+v.p*v.w,0);if(!best||mean>best.mean)best={i,j,mega:o,mean,V}}
    out.push(best)}
  return out.sort((a,b)=>b.mean-a.mean)}
