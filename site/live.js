// The live assistant's own logic: turns what you tapped into a turn, and says what to expect before anyone has moved.
export const GUARDS=/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct)$/,PIVOT=/^(uturn|voltswitch|flipturn|partingshot|chillyreception|teleport|batonpass)$/,BREAKS=/^(feint|hyperspacefury|hyperspacehole)$/;
export const GIVES={willowisp:'brn',thunderwave:'par',stunspore:'par',nuzzle:'par',spore:'slp',sleeppowder:'slp',hypnosis:'slp',sing:'slp',toxic:'tox',poisonpowder:'psn'};
const BRINGS={Drought:['wx','sun'],Drizzle:['wx','rain'],'Sand Stream':['wx','sand'],'Snow Warning':['wx','snow'],'Electric Surge':['ter','electric'],'Grassy Surge':['ter','grassy'],'Psychic Surge':['ter','psychic'],'Misty Surge':['ter','misty']};
// One finished turn. on: who's out, [{s,k,hp,st}]. order: keys in the order they moved. E[key]: {mv: move id | 'sw', tg: [keys], into, in2, hp, ko, st, why, mg, chg: [{w,v}] other HP changes}. info(id): {n, status, acc, at: stat changes on the target, me: on itself}
export function turn({on,order,E,info,bench,fld}){const A=[],key=q=>q.s+':'+q.k,by=Object.fromEntries(on.map(q=>[key(q),q])),guard=new Set,cur=k=>E[k].into?{s:by[k].s,k:E[k].into}:{s:by[k].s,k:by[k].k},gone=new Set,moved=new Set,hits={};
  for(const q of on)if(E[key(q)].mg)A.push({t:'mg',s:q.s,k:q.k});
  // Who landed something on whom, so each HP change can be shared between the attacks that did it
  for(const k of order){const e=E[k];if(!e.mv)continue;moved.add(k);if(e.mv==='sw'){if(e.into){A.push({t:'sw',s:by[k].s,k:by[k].k,to:e.into});gone.add(k)}continue}
    const m=info(e.mv),a={t:'mv',s:by[k].s,k:by[k].k,m:e.mv,n:m.n,...(m.status?{c:1}:{}),e:1,h:[]};if(GUARDS.test(e.mv))guard.add(k);
    for(const x of e.tg||[]){if(!E[x])continue;const w=gone.has(x)?cur(x):{s:by[x].s,k:by[x].k},h={s:w.s,k:w.k};if(guard.has(x)&&!BREAKS.test(e.mv)&&by[x].s!==by[k].s)h.r='block';else{if(BREAKS.test(e.mv))guard.delete(x);if(!m.status)(hits[x]??=[]).push({h,a,m});else if(Object.keys(m.at||{}).length)h.b={...m.at}}a.h.push(h)}
    A.push(a);a.me=m.me;if(PIVOT.test(e.mv)&&e.into){A.push({t:'sw',s:by[k].s,k:by[k].k,to:e.into});gone.add(k)}}
  const sum=(k,f)=>(E[k].chg||[]).reduce((a,q)=>a+(!f||q.v>0?q.v:0),0),fell={};
  const base=k=>E[k].into?bench(by[k].s,E[k].into):by[k];
  for(const k in hits){const e=E[k],L=hits[k].filter(z=>z.h.k===cur(k).k||!gone.has(k)),from=base(k).hp,drop=from+sum(k,e.ko)-(e.ko?0:e.hp);fell[k]=Math.max(0,drop);if(drop<=0){hits[k].forEach(z=>z.h.r=base(k).sub>0?'sub':z.m.acc<100?'miss':'immune');continue}const n=hits[k].length,each=Math.max(1,Math.floor(drop/n));hits[k].forEach((z,i)=>{z.h.p=i===n-1?Math.max(1,drop-each*(n-1)):each;if(e.ko&&i===n-1)z.h.ko=1;else if(Object.keys(z.m.at||{}).length)z.h.b={...z.m.at}});if(e.st&&e.st!==(base(k).st||'')&&!e.ko){hits[k][n-1].h.st=e.st;e.told=1}}
  for(const a of A)if(a.t==='mv'){if(a.me&&Object.keys(a.me).length&&(a.c||!a.h.length||a.h.some(h=>!h.r)))a.sb={...a.me};delete a.me}
  for(const q of on){const k=key(q),e=E[k],w=cur(k),b=base(k),hurt=hits[k]?.some(z=>!z.h.r);const G=e.chg||[],bad=G.filter(q=>q.v<0).at(-1);for(const q of G)if(!e.ko||q.v>0)A.push({t:'chg',s:w.s,k:w.k,w:q.w,v:q.v});const now=Math.max(1,Math.min(100,Math.max(1,b.hp-(hurt?fell[k]:0))+sum(k)));
    if(e.ko){if(!hurt)A.push(bad?{t:'chg',s:w.s,k:w.k,w:bad.w,v:bad.v,ko:1}:{t:'ko',s:w.s,k:w.k})}else{
      if(!moved.has(k)){const why=e.why||(hits[k]?.some(z=>z.a.m==='fakeout'&&!z.h.r)?'flinch':'');if(why)A.push({t:'no',s:q.s,k:q.k,why})}
      if((!hurt||G.length)&&e.hp!==now)A.push({t:'hp',s:w.s,k:w.k,v:e.hp});if(e.st&&!e.told&&e.st!==(b.st||''))A.push({t:'st',s:w.s,k:w.k,v:e.st})}delete e.told}
  for(const w in fld||{})A.push({t:'fld',w,v:fld[w]});
  for(const q of on){const e=E[key(q)];if(e.ko&&e.in2)A.push({t:'sw',s:q.s,k:null,i:q.i,to:e.in2})}return A}
// Before a turn, both players expect a Mega that hasn't happened yet, unless theirs already moved without one: put it in, with the weather, terrain or Intimidate it brings
export function expect(s,g,c){const P={me:'p1',them:'p2'};for(const w in P){const k=P[w];if(c.turns.some(t=>t.a.some(a=>a.t==='mg'&&a.s===w)))continue;const n=i=>g.sides[k].mons[i].species,i=s[k].act.find(i=>c.k?.[w]?.[n(i)]?.f&&(w==='me'||!c.turns.some(t=>t.a.some(a=>a.t==='mv'&&a.s===w&&a.k===n(i)))));if(i===undefined||s[k].mons[i].inn)continue;const q=c.k[w][g.sides[k].mons[i].species],o=k==='p1'?'p2':'p1',z=w==='me'?'them':'me';s[k].mons[i].mega=q.f;const B=BRINGS[q.m];if(B)s[B[0]]=B[1];
    if(q.m==='Special Order'){const b=s[k].mons[i].b;b.spa=Math.min(6,(b.spa||0)+1)}
    if(q.m==='Intimidate')for(const y of s[o].act){const d=c.k[z]?.[g.sides[o].mons[y].species]?.a,b=s[o].mons[y].b;b.atk=(b.atk||0)+(d==='Defiant'?1:-1)}}return s}
